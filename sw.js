'use strict';

const CACHE_NAME = `ipvpn-quest-v7`;
const APP_SHELL = [
  `./`,
  `./index.html`,
  `./styles.css`,
  `./data-plan.js`,
  `./data-tickets.js`,
  `./data-interview.js`,
  `./app.js?v=octet-3`,
  `./manifest.json`
];

self.addEventListener(`install`, function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(APP_SHELL);
  }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener(`activate`, function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.startsWith(`ipvpn-quest-`) && key !== CACHE_NAME;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () {
    return self.clients.claim();
  }));
});

self.addEventListener(`fetch`, function (event) {
  const request = event.request;
  if (request.method !== `GET`) return;
  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === `navigate`) {
    event.respondWith(fetch(request).then(function (response) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
      return response;
    }).catch(function () {
      return caches.match(request).then(function (cached) {
        return cached || caches.match(new URL(`./index.html`, self.registration.scope).href);
      });
    }));
    return;
  }

  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    });
  }));
});
