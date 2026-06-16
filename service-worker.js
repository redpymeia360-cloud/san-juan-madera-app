const CACHE = 'san-juan-madera-app-v1';
const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './data/products.json',
  './data/preload.js',
  './assets/logo.svg',
  './assets/madera_bundle.png',
  './assets/pino_cepillado.png',
  './assets/arcilla_1.jpeg',
  './assets/arcilla_2.jpeg',
  './assets/arcilla_3.jpeg',
  './assets/arcilla_4.jpeg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).catch(() => null));
});

self.addEventListener('fetch', event => {
  event.respondWith(caches.match(event.request).then(res => res || fetch(event.request)));
});