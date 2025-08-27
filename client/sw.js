// Service Worker for Potato Transport Control PWA
const CACHE_NAME = 'potato-transport-v1';
const STATIC_CACHE_URLS = [
  '/',
  '/login',
  '/harvester',
  '/weighbridge',
  '/observer',
  '/manifest.json'
];

// API cache patterns
const API_CACHE_PATTERNS = [
  /^\/api\/vehicles$/,
  /^\/api\/load-tickets/,
  /^\/api\/pins$/
];

// Offline queue for failed requests
const OFFLINE_QUEUE_NAME = 'offline-queue';
let offlineQueue = [];

// Install event - cache static resources
self.addEventListener('install', (event) => {
  console.log('Service Worker installing');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Caching static resources');
        return cache.addAll(STATIC_CACHE_URLS);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && cacheName !== OFFLINE_QUEUE_NAME) {
              console.log('Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        return self.clients.claim();
      })
  );
});

// Fetch event - handle all network requests
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Handle API requests
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiRequest(request));
    return;
  }

  // Handle static resource requests
  event.respondWith(handleStaticRequest(request));
});

// Handle API requests with offline fallback
async function handleApiRequest(request) {
  const url = new URL(request.url);
  const method = request.method.toLowerCase();
  
  try {
    // Try network first
    const networkResponse = await fetch(request);
    
    // Cache successful GET requests
    if (method === 'get' && networkResponse.ok) {
      const shouldCache = API_CACHE_PATTERNS.some(pattern => 
        pattern.test(url.pathname)
      );
      
      if (shouldCache) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, networkResponse.clone());
      }
    }
    
    return networkResponse;
  } catch (error) {
    console.log('API request failed, attempting offline handling:', url.pathname);
    
    // For GET requests, try to serve from cache
    if (method === 'get') {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) {
        console.log('Serving cached API response:', url.pathname);
        return cachedResponse;
      }
    }
    
    // For POST/PATCH/PUT requests, add to offline queue
    if (['post', 'patch', 'put'].includes(method)) {
      await queueOfflineRequest(request);
      
      // Return a custom response indicating offline queuing
      return new Response(
        JSON.stringify({
          message: 'Request queued for when connection is restored',
          offline: true,
          queued: true
        }),
        {
          status: 202,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    
    // Return network error for other requests
    return new Response(
      JSON.stringify({
        message: 'Network unavailable',
        offline: true
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

// Handle static resource requests
async function handleStaticRequest(request) {
  try {
    // Try network first for navigation requests
    if (request.mode === 'navigate') {
      const networkResponse = await fetch(request);
      return networkResponse;
    }
    
    // For other requests, try cache first, then network
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    
    // Cache successful responses
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    // For navigation requests, return the cached index page
    if (request.mode === 'navigate') {
      const cachedIndex = await caches.match('/');
      if (cachedIndex) {
        return cachedIndex;
      }
    }
    
    // Return a generic offline response
    return new Response(
      'Offline - Content not available',
      { status: 503, statusText: 'Service Unavailable' }
    );
  }
}

// Queue offline requests
async function queueOfflineRequest(request) {
  try {
    const requestData = {
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers.entries()),
      body: request.method !== 'GET' ? await request.text() : null,
      timestamp: Date.now()
    };
    
    // Add to memory queue
    offlineQueue.push(requestData);
    
    // Persist to cache storage
    const cache = await caches.open(OFFLINE_QUEUE_NAME);
    const queueResponse = new Response(JSON.stringify(offlineQueue));
    await cache.put(new Request('offline-queue'), queueResponse);
    
    console.log('Queued offline request:', request.url);
  } catch (error) {
    console.error('Failed to queue offline request:', error);
  }
}

// Process offline queue when connection is restored
async function processOfflineQueue() {
  if (offlineQueue.length === 0) {
    // Load queue from cache storage
    try {
      const cache = await caches.open(OFFLINE_QUEUE_NAME);
      const queueResponse = await cache.match('offline-queue');
      if (queueResponse) {
        const queueData = await queueResponse.json();
        offlineQueue = Array.isArray(queueData) ? queueData : [];
      }
    } catch (error) {
      console.error('Failed to load offline queue:', error);
    }
  }
  
  if (offlineQueue.length === 0) return;
  
  console.log(`Processing ${offlineQueue.length} offline requests`);
  
  const processedRequests = [];
  
  for (const requestData of offlineQueue) {
    try {
      const request = new Request(requestData.url, {
        method: requestData.method,
        headers: requestData.headers,
        body: requestData.body
      });
      
      const response = await fetch(request);
      
      if (response.ok) {
        console.log('Successfully processed offline request:', requestData.url);
        processedRequests.push(requestData);
      } else {
        console.error('Failed to process offline request:', requestData.url, response.status);
      }
    } catch (error) {
      console.error('Error processing offline request:', requestData.url, error);
      // Keep failed requests in queue for retry
    }
  }
  
  // Remove processed requests from queue
  if (processedRequests.length > 0) {
    offlineQueue = offlineQueue.filter(req => 
      !processedRequests.some(processed => 
        processed.url === req.url && processed.timestamp === req.timestamp
      )
    );
    
    // Update cache storage
    try {
      const cache = await caches.open(OFFLINE_QUEUE_NAME);
      const queueResponse = new Response(JSON.stringify(offlineQueue));
      await cache.put(new Request('offline-queue'), queueResponse);
    } catch (error) {
      console.error('Failed to update offline queue cache:', error);
    }
    
    // Notify clients about sync
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'OFFLINE_SYNC_COMPLETE',
        processedCount: processedRequests.length,
        remainingCount: offlineQueue.length
      });
    });
  }
}

// Listen for online events to process offline queue
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CHECK_OFFLINE_QUEUE') {
    processOfflineQueue();
  }
});

// Background sync (if supported)
if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
  self.addEventListener('sync', (event) => {
    if (event.tag === 'background-sync') {
      event.waitUntil(processOfflineQueue());
    }
  });
}

// Periodic background sync for queue processing
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'queue-sync') {
    event.waitUntil(processOfflineQueue());
  }
});

console.log('Service Worker loaded');
