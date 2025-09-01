// Core map logic with Vanilla JS and Leaflet.js

let map;
let userMarker;
let markers = [];
let routeLayer;

function initMap() {
    // Initialize the map centered on user's location or default location
    map = L.map('map').setView([0, 0], 13);

    // Add OpenStreetMap tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Try to get user's location
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            position => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                map.setView([lat, lng], 13);
                userMarker = L.marker([lat, lng], {title: "Your Location"}).addTo(map);
            },
            () => {
                // If user denies or error, set default location
                setDefaultLocation();
            }
        );
    } else {
        setDefaultLocation();
    }
}

function setDefaultLocation() {
    const defaultLat = 40.7128; // New York City
    const defaultLng = -74.0060;
    map.setView([defaultLat, defaultLng], 13);
    userMarker = L.marker([defaultLat, defaultLng], {title: "Default Location"}).addTo(map);
}

function clearMarkers() {
    markers.forEach(marker => {
        map.removeLayer(marker);
    });
    markers = [];
}

function addMarker(lat, lng, popupContent, category) {
    const marker = L.marker([lat, lng]);
    if (popupContent) {
        marker.bindPopup(popupContent);
    }
    marker.category = category || 'default';
    marker.addTo(map);
    markers.push(marker);
    return marker;
}

function clearRoute() {
    if (routeLayer) {
        map.removeLayer(routeLayer);
        routeLayer = null;
    }
}

function drawRoute(routeGeoJson) {
    clearRoute();
    routeLayer = L.geoJSON(routeGeoJson, {
        style: {
            color: 'blue',
            weight: 5,
            opacity: 0.7
        }
    }).addTo(map);
}
