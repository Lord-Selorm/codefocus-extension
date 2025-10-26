// Common ad and tracking domains to block
const AD_DOMAINS = [
  'doubleclick.net', 'googleadservices.com', 'googletagservices.com',
  'googlesyndication.com', 'google-analytics.com', 'facebook.net',
  'scorecardresearch.com', 'quantserve.com', 'addthis.com',
  'adnxs.com', 'exelator.com', 'advertising.com', 'rubiconproject.com',
  'openx.net', 'criteo.com', 'adsrvr.org', 'taboola.com',
  'outbrain.com', 'adroll.com', 'amazon-adsystem.com'
];

// Track blocked requests
let blockCount = 0;
let whitelistedSites = [];

// Load whitelisted sites from storage
function loadWhitelistedSites() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['whitelistedSites'], (result) => {
      whitelistedSites = result.whitelistedSites || [];
      resolve(whitelistedSites);
    });
  });
}

// Check if URL is whitelisted
function isWhitelisted(url) {
  try {
    const hostname = new URL(url).hostname.replace('www.', '');
    return whitelistedSites.some(site => hostname.includes(site));
  } catch (e) {
    return false;
  }
}

// Increment block counter
function incrementBlockCount() {
  blockCount++;
  updateBlockCounterUI();
}

// Update the block counter in the UI
function updateBlockCounterUI() {
  chrome.runtime.sendMessage({
    action: 'updateBlockCount',
    count: blockCount
  });
}

// Create dynamic rules for ad blocking
async function updateAdBlockingRules(enable) {
  try {
    // Get existing rules to clean up
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const existingRuleIds = existingRules.map(rule => rule.id);
    
    // Remove existing rules
    if (existingRuleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: existingRuleIds
      });
    }

    if (enable) {
      // Create rules for each ad domain with unique IDs starting from 1000
      const rules = AD_DOMAINS.map((domain, index) => ({
        id: 1000 + index, // Start from 1000 to avoid conflicts
        priority: 1,
        action: { type: 'block' },
        condition: {
          urlFilter: `*://*.${domain}/*`,
          resourceTypes: ['script', 'image', 'stylesheet', 'font', 'media', 'websocket']
        }
      }));

      // Add the new rules in chunks to avoid hitting limits
      const CHUNK_SIZE = 50;
      for (let i = 0; i < rules.length; i += CHUNK_SIZE) {
        const chunk = rules.slice(i, i + CHUNK_SIZE);
        await chrome.declarativeNetRequest.updateDynamicRules({
          addRules: chunk,
          removeRuleIds: []
        });
      }
    }
  } catch (error) {
    console.error('Error updating ad blocking rules:', error);
  }
}

// Initialize with default blocked sites if none exist
chrome.runtime.onInstalled.addListener(async () => {
  const result = await chrome.storage.sync.get(['blockedSites', 'adBlockingEnabled']);
  const updates = {};
  
  if (!result.blockedSites) {
    updates.blockedSites = [
      'facebook.com',
      'twitter.com',
      'instagram.com',
      'reddit.com',
      'youtube.com',
      'netflix.com',
      'tiktok.com'
    ];
  }
  
  if (result.adBlockingEnabled === undefined) {
    updates.adBlockingEnabled = true; // Enable ad blocking by default
  }
  
  if (Object.keys(updates).length > 0) {
    await chrome.storage.sync.set(updates);
  }
  
  // Set up declarative net request rules for ad blocking
  await updateAdBlockingRules(updates.adBlockingEnabled !== false);
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggleAdBlocking') {
    updateAdBlockingRules(request.enabled);
  } else if (request.action === 'updateWhitelist') {
    whitelistedSites = request.whitelistedSites || [];
    // Reapply rules with updated whitelist
    chrome.storage.sync.get(['adBlockingEnabled'], result => {
      updateAdBlockingRules(result.adBlockingEnabled !== false);
    });
  } else if (request.action === 'getBlockCount') {
    sendResponse({ count: blockCount });
  }
  return true; // Required for async sendResponse
});

// Listen for rule matches to update block counter (only in dev mode)
if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    if (AD_DOMAINS.some(domain => info.request.url.includes(domain))) {
      incrementBlockCount();
    }
  });
}

// Listen for web navigation and block sites if they're in the blocked list
chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameType === 'outermost_frame') {
    chrome.storage.sync.get(['blockedSites', 'isFocusSession'], (result) => {
      const blockedSites = result.blockedSites || [];
      const isFocusSession = result.isFocusSession || false;
      
      // Only block if in focus session or if site is in blocked list
      if (isFocusSession || blockedSites.some(site => details.url.includes(site))) {
        const url = new URL(details.url);
        const domain = url.hostname.replace('www.', '');
        
        if (blockedSites.includes(domain) || isFocusSession) {
          // Redirect to the blocked page
          chrome.tabs.update(details.tabId, {
            url: chrome.runtime.getURL('blocked.html') + '?url=' + encodeURIComponent(details.url) + '&domain=' + encodeURIComponent(domain)
          });
        }
      }
    });
  }
}, { url: [{ schemes: ['http', 'https'] }]});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateBlockedSites') {
    // Update the blocked sites list
    chrome.storage.sync.set({ blockedSites: request.sites });
  } else if (request.action === 'startFocusSession') {
    // Start focus session
    chrome.storage.sync.set({ isFocusSession: true });
    // Set an alarm for 25 minutes from now
    chrome.alarms.create('focusTimer', { delayInMinutes: 25 });
  } else if (request.action === 'stopFocusSession') {
    // Stop focus session
    chrome.storage.sync.set({ isFocusSession: false });
    chrome.alarms.clear('focusTimer');
  } else if (request.action === 'toggleAdBlocking') {
    // Toggle ad blocking
    const enabled = request.enabled;
    chrome.storage.sync.set({ adBlockingEnabled: enabled });
    updateAdBlockingRules(enabled);
  } else if (request.action === 'updateWhitelist') {
    // Update whitelisted sites
    whitelistedSites = request.whitelistedSites || [];
    updateAdBlockingRules(true); // Refresh rules with new whitelist
  } else if (request.action === 'getBlockCount') {
    // Return current block count
    sendResponse({ count: blockCount });
    return;
  }
  
  // Send response for async operations
  if (sendResponse) {
    sendResponse({ status: 'success' });
  }
  return true; // Required for async response
});

// Listen for block count updates
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateBlockCount') {
    blockCount = request.count || 0;
  }
});

// Reset block counter daily
chrome.alarms.create('resetBlockCounter', { periodInMinutes: 1440 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'resetBlockCounter') {
    blockCount = 0;
  }
});

// Load whitelisted sites on startup
loadWhitelistedSites();

// Handle focus timer completion
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'focusTimer') {
    // End focus session when timer completes
    chrome.storage.sync.set({ isFocusSession: false });
    
    // Show notification
    chrome.notifications.create({
      type: 'basic',
      title: 'Focus Session Complete',
      message: 'Great job! Your focus session is complete.'
    });
  }
});

// Handle installation
chrome.runtime.onInstalled.addListener(() => {
  // Set default settings
  chrome.storage.sync.set({
    isFocusSession: false,
    blockedSites: [
      'facebook.com',
      'twitter.com',
      'instagram.com',
      'reddit.com',
      'youtube.com',
      'netflix.com',
      'tiktok.com'
    ]
  });
});
