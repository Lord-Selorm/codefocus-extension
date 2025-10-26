// Content script for CodeFocus extension with ad-blocking
// This script runs in the context of web pages

// Common ad and tracking domains to block
const AD_DOMAINS = [
  'doubleclick.net', 'googleadservices.com', 'googletagservices.com',
  'googlesyndication.com', 'google-analytics.com', 'facebook.net',
  'scorecardresearch.com', 'quantserve.com', 'addthis.com',
  'adnxs.com', 'exelator.com', 'advertising.com', 'rubiconproject.com',
  'openx.net', 'criteo.com', 'adsrvr.org', 'advertising.com', 'taboola.com',
  'outbrain.com', 'adroll.com', 'amazon-adsystem.com'
];

// Common ad element selectors
const AD_SELECTORS = [
  'iframe[src*="ads"]', 'div[class*="ad-"]', 'div[class*="Ad-"]',
  'div[id*="ad-"]', 'div[id*="Ad-"]', 'div[class*="banner"]',
  'ins.adsbygoogle', 'div[data-ad-status]', 'div[data-ad-slot]',
  'div[data-ad-preview]', 'div[data-google-query-id]', 'div[data-google-query-id]',
  'div[data-ad-client]', 'div[data-ad-slot]', 'div[data-ad-format]',
  'div[data-ad-layout]', 'div[data-ad-layout-key]', 'div[data-ad-format]',
  'div[data-adtest]', 'div[data-ad-break-test]', 'div[data-ad-preview]',
  'div[data-ad-status]', 'div[data-ad-refresh]', 'div[data-ad-refresh-options]',
  'div[data-ad-refresh-time]', 'div[data-ad-refresh-type]', 'div[data-ad-refresh-url]',
  'div[data-ad-refresh-viewable]', 'div[data-ad-refresh-viewport]', 'div[data-ad-refresh-viewport-margin]',
  'div[data-ad-refresh-viewport-offset]', 'div[data-ad-refresh-viewport-padding]',
  'div[data-ad-refresh-viewport-selector]', 'div[data-ad-refresh-viewport-tolerance]',
  'div[data-ad-refresh-viewport-threshold]', 'div[data-ad-refresh-viewport-unit]',
  'div[data-ad-refresh-viewport-update]', 'div[data-ad-refresh-viewport-watch]',
  'div[data-ad-refresh-viewport-watch-margin]', 'div[data-ad-refresh-viewport-watch-offset]',
  'div[data-ad-refresh-viewport-watch-padding]', 'div[data-ad-refresh-viewport-watch-selector]',
  'div[data-ad-refresh-viewport-watch-tolerance]', 'div[data-ad-refresh-viewport-watch-threshold]',
  'div[data-ad-refresh-viewport-watch-unit]', 'div[data-ad-refresh-viewport-watch-update]',
  'div[data-ad-refresh-viewport-watch-visibility]', 'div[data-ad-refresh-viewport-watch-visibility-margin]',
  'div[data-ad-refresh-viewport-watch-visibility-offset]', 'div[data-ad-refresh-viewport-watch-visibility-padding]',
  'div[data-ad-refresh-viewport-watch-visibility-selector]', 'div[data-ad-refresh-viewport-watch-visibility-tolerance]',
  'div[data-ad-refresh-viewport-watch-visibility-threshold]', 'div[data-ad-refresh-viewport-watch-visibility-unit]',
  'div[data-ad-refresh-viewport-watch-visibility-update]', 'div[data-ad-refresh-viewport-watch-visibility-watch]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-margin]', 'div[data-ad-refresh-viewport-watch-visibility-watch-offset]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-padding]', 'div[data-ad-refresh-viewport-watch-visibility-watch-selector]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-tolerance]', 'div[data-ad-refresh-viewport-watch-visibility-watch-threshold]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-unit]', 'div[data-ad-refresh-viewport-watch-visibility-watch-update]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-visibility]', 'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-margin]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-offset]', 'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-padding]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-selector]', 'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-tolerance]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-threshold]', 'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-unit]',
  'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-update]', 'div[data-ad-refresh-viewport-watch-visibility-watch-visibility-watch]'
];

// Function to block ads by hiding elements
function blockAds() {
  // Block elements by selector
  AD_SELECTORS.forEach(selector => {
    document.querySelectorAll(selector).forEach(el => {
      if (el && el.style) {
        el.style.display = 'none';
        el.style.visibility = 'hidden';
      }
    });
  });

  // Block iframes with ad domains
  document.querySelectorAll('iframe').forEach(iframe => {
    try {
      const src = iframe.src || '';
      if (AD_DOMAINS.some(domain => src.includes(domain))) {
        iframe.style.display = 'none';
        iframe.style.visibility = 'hidden';
      }
    } catch (e) {
      // Cross-origin iframe, can't access src
    }
  });
}

// Run ad blocking when the page loads
document.addEventListener('DOMContentLoaded', blockAds);
// Also run after a delay to catch dynamically loaded ads
setTimeout(blockAds, 1000);
setTimeout(blockAds, 3000);

// Listen for messages from the background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'checkBlocked') {
    // Check if current URL is in blocked list
    chrome.storage.sync.get(['blockedSites'], (result) => {
      const blockedSites = result.blockedSites || [];
      const currentUrl = window.location.href;
      
      const isBlocked = blockedSites.some(site => {
        try {
          const url = new URL(currentUrl);
          return url.hostname.includes(site);
        } catch (e) {
          return false;
        }
      });
      
      sendResponse({ isBlocked });
    });
    return true; // Required for async response
  }
});

// Check if current page should be blocked on load
chrome.storage.sync.get(['blockedSites', 'isFocusSession'], (result) => {
  const { blockedSites = [], isFocusSession = false } = result;
  
  // Only run on http/https pages
  if (!window.location.protocol.startsWith('http')) return;
  
  const currentUrl = window.location.href;
  const url = new URL(currentUrl);
  const domain = url.hostname.replace('www.', '');
  
  // Check if current domain is in blocked list or if we're in a focus session
  const shouldBlock = isFocusSession || blockedSites.some(site => domain.includes(site));
  
  if (shouldBlock) {
    // If we're not already on the blocked page, redirect
    if (!window.location.href.includes(chrome.runtime.id)) {
      window.location.href = chrome.runtime.getURL('blocked.html') + 
        '?url=' + encodeURIComponent(currentUrl) + 
        '&domain=' + encodeURIComponent(domain);
    }
  }
});
