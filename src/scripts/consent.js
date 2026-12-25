const key = 'cookies-consent-v2';
const measurementId = 'G-WG7WJG9NE3';
const banner = document.querySelector('#analytics-consent');
const settings = document.querySelector('.consent-settings');
const error = banner.querySelector('.consent-banner__error');
const analyticsPage = banner.dataset.analyticsPage === 'true';
let analyticsLoaded = false;
let adsenseLoaded = false;

function showError() {
  banner.hidden = false;
  error.hidden = false;
}

function loadAnalytics() {
  if (!analyticsPage || analyticsLoaded) return;
  analyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', measurementId);
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.addEventListener('error', () => console.error('No se pudo cargar Google Analytics.'));
  document.head.appendChild(script);
}

function loadAdsense() {
  if (adsenseLoaded) return;
  const source = document.querySelector('[data-consent-adsense]');
  const script = document.createElement('script');
  script.async = true;
  script.src = source.src;
  script.crossOrigin = 'anonymous';
  script.addEventListener('error', () => console.error('No se pudo cargar Google AdSense.'));
  document.head.appendChild(script);
  adsenseLoaded = true;
}

function applyChoice(choice) {
  if (choice === 'granted') {
    banner.hidden = true;
    window[`ga-disable-${measurementId}`] = false;
    loadAnalytics();
    loadAdsense();
  } else if (choice === 'denied') {
    banner.hidden = true;
    if (analyticsLoaded || adsenseLoaded) {
      window[`ga-disable-${measurementId}`] = true;
      window.location.reload();
    }
  } else {
    if (analyticsLoaded || adsenseLoaded) {
      window[`ga-disable-${measurementId}`] = true;
      window.location.reload();
    } else {
      banner.hidden = false;
    }
  }
}

const askConsent = banner.dataset.askConsent === 'true';

settings.addEventListener('click', () => {
  error.hidden = true;
  banner.hidden = false;
  banner.querySelector('[data-consent="denied"]').focus();
});

banner.querySelectorAll('[data-consent]').forEach((button) => {
  button.addEventListener('click', () => {
    const choice = button.dataset.consent;
    try {
      localStorage.setItem(key, choice);
    } catch (storageError) {
      console.error('No se pudo guardar la preferencia de cookies.', storageError);
      if (analyticsLoaded) {
        window[`ga-disable-${measurementId}`] = true;
      }
      showError();
      return;
    }
    error.hidden = true;
    applyChoice(choice);
  });
});

if (askConsent) {
  settings.hidden = false;
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) applyChoice(event.newValue);
  });

  try {
    applyChoice(localStorage.getItem(key));
  } catch (storageError) {
    console.error('No se pudo leer la preferencia de cookies.', storageError);
    showError();
  }
}
