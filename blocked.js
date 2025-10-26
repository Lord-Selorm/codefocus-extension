// Get URL parameters
const urlParams = new URLSearchParams(window.location.search);
const blockedUrl = urlParams.get('url');
const blockedDomain = urlParams.get('domain');

// Set the blocked domain in the UI
document.getElementById('blockedDomain').textContent = blockedDomain || 'this website';

// Go back button
document.getElementById('goBack').addEventListener('click', () => {
  window.history.back();
});

// Open extension options
document.getElementById('openOptions').addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'openOptionsPage' });
});

// Update timer if in focus session
function updateTimer() {
  chrome.storage.sync.get(['focusEndTime'], (result) => {
    if (result.focusEndTime) {
      const now = new Date().getTime();
      const timeLeft = Math.max(0, result.focusEndTime - now);
      
      if (timeLeft > 0) {
        const minutes = Math.floor(timeLeft / (1000 * 60));
        const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
        document.getElementById('timer').textContent = 
          `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
      } else {
        document.getElementById('timer').textContent = '00:00';
      }
    } else {
      document.getElementById('timer').style.display = 'none';
    }
  });
}

// Update timer every second
setInterval(updateTimer, 1000);
updateTimer(); // Initial update

// Motivational quotes
const quotes = [
  "Stay focused, stay productive!",
  "Every minute counts. Make it productive!",
  "Your future self will thank you for staying focused.",
  "One small step at a time leads to big achievements.",
  "The secret of getting ahead is getting started.",
  "Productivity is never an accident. It's always the result of a commitment to excellence.",
  "You don't have to be great to start, but you have to start to be great.",
  "The way to get started is to quit talking and begin doing.",
  "Your time is limited, don't waste it living someone else's life.",
  "The only way to do great work is to love what you do."
];

// Show random quote
document.getElementById('motivation').textContent = 
  '"' + quotes[Math.floor(Math.random() * quotes.length)] + '"';

// Listen for messages from the background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'focusSessionEnded') {
    // If focus session ended, allow access to the page
    if (blockedUrl) {
      window.location.href = blockedUrl;
    }
  }
  sendResponse({ status: 'success' });
  return true;
});
