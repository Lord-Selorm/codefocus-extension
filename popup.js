// Load blocked sites and settings when popup opens
document.addEventListener('DOMContentLoaded', function() {
  loadBlockedSites();
  loadWhitelistedSites();
  loadAdBlockingSetting();
  setupEventListeners();
  updateTimerDisplay(25 * 60); // 25 minutes in seconds
  
  // Initialize block counter
  updateBlockCounter();
  
  // Request updated block count from background
  chrome.runtime.sendMessage({ action: 'getBlockCount' }, function(response) {
    if (response && response.count !== undefined) {
      updateBlockCounter(response.count);
    }
  });
});

// Load and display blocked sites
function loadBlockedSites() {
  chrome.storage.sync.get(['blockedSites'], function(result) {
    const blockedSites = result.blockedSites || [];
    const blockedSitesList = document.getElementById('blockedSites');
    blockedSitesList.innerHTML = '';
    
    if (blockedSites.length === 0) {
      blockedSitesList.innerHTML = '<div>No sites blocked yet</div>';
      return;
    }
    
    blockedSites.forEach(site => {
      const siteElement = document.createElement('div');
      siteElement.className = 'block-item';
      siteElement.innerHTML = `
        <span>${site}</span>
        <button class="remove-site" data-site="${site}">×</button>
      `;
      blockedSitesList.appendChild(siteElement);
    });
    
    // Add event listeners to remove buttons
    document.querySelectorAll('.remove-site').forEach(button => {
      button.addEventListener('click', function() {
        const siteToRemove = this.getAttribute('data-site');
        removeBlockedSite(siteToRemove);
      });
    });
  });
}

// Set up event listeners
function setupEventListeners() {
  // Add site to blocklist
  document.getElementById('addSite').addEventListener('click', addSiteToBlocklist);
  
  // Allow adding with Enter key
  document.getElementById('siteInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      addSiteToBlocklist();
    }
  });
  
    // Toggle ad blocking
  document.getElementById('adBlockToggle').addEventListener('change', function(e) {
    const enabled = e.target.checked;
    chrome.runtime.sendMessage({
      action: 'toggleAdBlocking',
      enabled: enabled
    });
  });
  
  // Add to whitelist
  document.getElementById('addToWhitelist').addEventListener('click', addToWhitelist);
  
  // Add to whitelist on Enter
  document.getElementById('whitelistInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      addToWhitelist();
    }
  });
  
  // Focus timer controls
  document.getElementById('startFocus').addEventListener('click', startFocusTimer);
}

// Add a site to the blocklist
function addSiteToBlocklist() {
  const siteInput = document.getElementById('siteInput');
  let site = siteInput.value.trim().toLowerCase();
  
  // Basic URL formatting
  if (!site.startsWith('http')) {
    site = 'https://' + site;
  }
  
  try {
    const url = new URL(site);
    site = url.hostname.replace('www.', '');
    
    chrome.storage.sync.get(['blockedSites'], function(result) {
      const blockedSites = result.blockedSites || [];
      
      if (!blockedSites.includes(site)) {
        blockedSites.push(site);
        chrome.storage.sync.set({ blockedSites }, function() {
          loadBlockedSites();
          siteInput.value = '';
          // Notify background script to update blocking rules
          chrome.runtime.sendMessage({ action: 'updateBlockedSites', sites: blockedSites });
        });
      }
    });
  } catch (e) {
    alert('Please enter a valid URL');
  }
}

// Remove a site from the blocklist
function removeBlockedSite(site) {
  chrome.storage.sync.get(['blockedSites'], function(result) {
    let blockedSites = result.blockedSites || [];
    blockedSites = blockedSites.filter(s => s !== site);
    
    chrome.storage.sync.set({ blockedSites }, function() {
      loadBlockedSites();
      // Notify background script to update blocking rules
      chrome.runtime.sendMessage({ action: 'updateBlockedSites', sites: blockedSites });
    });
  });
}

// Timer functionality
let timerInterval;
let timeLeft = 25 * 60; // 25 minutes in seconds

function startFocusTimer() {
  const button = document.getElementById('startFocus');
  
  if (button.textContent.includes('Start')) {
    // Start the timer
    button.textContent = 'Stop';
    button.style.background = '#e74c3c';
    
    // Start the timer
    timerInterval = setInterval(() => {
      timeLeft--;
      updateTimerDisplay(timeLeft);
      
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        // Notify the user
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: 'Focus Timer Complete',
          message: 'Great job! Your focus session is complete.'
        });
        button.textContent = 'Start Focus (25m)';
        button.style.background = '#3498db';
        timeLeft = 25 * 60; // Reset timer
        updateTimerDisplay(timeLeft);
      }
    }, 1000);
  } else {
    // Stop the timer
    clearInterval(timerInterval);
    button.textContent = 'Start Focus (25m)';
    button.style.background = '#3498db';
    timeLeft = 25 * 60; // Reset timer
    updateTimerDisplay(timeLeft);
    // Send message to background script to stop blocking
    chrome.runtime.sendMessage({ action: 'stopFocusSession' });
  }
}

// Whitelist management
function loadWhitelistedSites() {
  chrome.storage.sync.get(['whitelistedSites'], function(result) {
    const whitelistedSites = result.whitelistedSites || [];
    const whitelistContainer = document.getElementById('whitelistedSites');
    whitelistContainer.innerHTML = '';
    
    if (whitelistedSites.length === 0) {
      whitelistContainer.innerHTML = '<div class="whitelist-empty">No whitelisted sites</div>';
      return;
    }
    
    whitelistedSites.forEach(site => {
      const siteElement = document.createElement('div');
      siteElement.className = 'whitelist-item';
      siteElement.innerHTML = `
        <span>${site}</span>
        <button class="remove-whitelist" data-site="${site}">×</button>
      `;
      whitelistContainer.appendChild(siteElement);
    });
    
    // Add event listeners to remove buttons
    document.querySelectorAll('.remove-whitelist').forEach(button => {
      button.addEventListener('click', function() {
        const siteToRemove = this.getAttribute('data-site');
        removeFromWhitelist(siteToRemove);
      });
    });
  });
}

function addToWhitelist() {
  const input = document.getElementById('whitelistInput');
  let site = input.value.trim().toLowerCase();
  
  // Basic URL formatting
  if (site.startsWith('http://')) site = site.substring(7);
  if (site.startsWith('https://')) site = site.substring(8);
  if (site.startsWith('www.')) site = site.substring(4);
  site = site.split('/')[0]; // Remove any paths
  
  if (!site) return;
  
  chrome.storage.sync.get(['whitelistedSites'], function(result) {
    const whitelistedSites = result.whitelistedSites || [];
    
    if (!whitelistedSites.includes(site)) {
      whitelistedSites.push(site);
      chrome.storage.sync.set({ whitelistedSites }, function() {
        input.value = '';
        loadWhitelistedSites();
        // Notify background script to update whitelist
        chrome.runtime.sendMessage({
          action: 'updateWhitelist',
          whitelistedSites: whitelistedSites
        });
      });
    }
  });
}

function removeFromWhitelist(site) {
  chrome.storage.sync.get(['whitelistedSites'], function(result) {
    const whitelistedSites = result.whitelistedSites || [];
    const updatedList = whitelistedSilters.filter(s => s !== site);
    
    chrome.storage.sync.set({ whitelistedSites: updatedList }, function() {
      loadWhitelistedSites();
      // Notify background script to update whitelist
      chrome.runtime.sendMessage({
        action: 'updateWhitelist',
        whitelistedSites: updatedList
      });
    });
  });
}

function updateBlockCounter(count) {
  const counter = document.getElementById('blockCounter');
  if (counter) {
    if (count !== undefined) {
      counter.textContent = `${count} ads blocked`;
    } else {
      // If no count provided, just show the text
      counter.textContent = counter.textContent || '0 ads blocked';
    }
  }
}

function updateTimerDisplay(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  const display = document.getElementById('timerDisplay');
  if (display) {
    display.textContent = `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  }
}
