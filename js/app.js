// jQuery for DOM manipulation, AJAX, event handling

$(document).ready(function() {
    initMap(); // From map.js

    // Load predefined places
    loadPredefinedPlaces();

    // Load favorites from localStorage
    loadFavorites();

    // Search functionality
    $('#search-input').on('input', function() {
        const query = $(this).val();
        if (query.length > 2) {
            searchLocations(query);
        } else {
            $('#suggestions').hide();
        }
    });

    // Handle suggestion click
    $(document).on('click', '.suggestion-item', function() {
        const lat = $(this).data('lat');
        const lng = $(this).data('lng');
        const name = $(this).text();
        map.setView([lat, lng], 15);
        addMarker(lat, lng, `<b>${name}</b><br><button onclick="addToFavorites('${name}', ${lat}, ${lng})">Add to Favorites</button>`, 'search');
        $('#suggestions').hide();
        $('#search-input').val('');
    });

    // Filter functionality
    $('.filter-btn').on('click', function() {
        const category = $(this).data('category');
        $('.filter-btn').removeClass('active');
        $(this).addClass('active');
        filterMarkers(category);
    });

    // Sidebar toggle
    $('#toggle-sidebar').on('click', function() {
        $('#sidebar').toggleClass('collapsed');
        if ($('#sidebar').hasClass('collapsed')) {
            $('#sidebar').animate({width: '0%'}, 300);
            $('#map').animate({width: '100%'}, 300);
        } else {
            $('#sidebar').animate({width: '30%'}, 300);
            $('#map').animate({width: '70%'}, 300);
        }
    });

    // Dark mode toggle
    $('#dark-mode-toggle').on('click', function() {
        $('body').toggleClass('dark-mode');
    });

    // Handle marker popup for routing
    map.on('popupopen', function(e) {
        const marker = e.popup._source;
        if (marker.category !== 'user') {
            // Add route button if not user marker
            const popupContent = e.popup.getContent();
            if (!popupContent.includes('Get Route')) {
                e.popup.setContent(popupContent + '<br><button onclick="getRoute(' + marker.getLatLng().lat + ', ' + marker.getLatLng().lng + ')">Get Route</button>');
            }
        }
    });

    // Distance calculator button click
    $('#calculate-distance').on('click', function() {
        const start = $('#start-location').val();
        const end = $('#end-location').val();
        if (start && end) {
            calculateDistance(start, end);
        } else {
            $('#distance-result').text('Please enter both start and end locations.');
        }
    });
});

function searchLocations(query) {
    $.ajax({
        url: 'https://nominatim.openstreetmap.org/search',
        data: {
            q: query,
            format: 'json',
            limit: 5
        },
        success: function(data) {
            displaySuggestions(data);
        },
        error: function() {
            console.error('Error searching locations');
        }
    });
}

function displaySuggestions(results) {
    const suggestions = $('#suggestions');
    suggestions.empty();
    if (results.length > 0) {
        results.forEach(result => {
            const item = $('<div class="suggestion-item"></div>')
                .text(result.display_name)
                .data('lat', result.lat)
                .data('lng', result.lon);
            suggestions.append(item);
        });
        suggestions.show();
    } else {
        suggestions.hide();
    }
}

function loadPredefinedPlaces() {
    $.getJSON('data/places.json', function(data) {
        data.forEach(place => {
            addMarker(place.lat, place.lng, `<b>${place.name}</b><br>${place.address}<br><img src="${place.image}" width="100"><br><button onclick="addToFavorites('${place.name}', ${place.lat}, ${place.lng})">Add to Favorites</button>`, place.category);
        });
    });
}

function filterMarkers(category) {
    markers.forEach(marker => {
        if (category === 'all' || marker.category === category) {
            map.addLayer(marker);
        } else {
            map.removeLayer(marker);
        }
    });
}

function addToFavorites(name, lat, lng) {
    const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
    favorites.push({name, lat, lng});
    localStorage.setItem('favorites', JSON.stringify(favorites));
    loadFavorites();
}

function loadFavorites() {
    const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
    const list = $('#favorites-list');
    list.empty();
    favorites.forEach(fav => {
        const item = $('<li></li>').text(fav.name);
        item.on('click', function() {
            map.setView([fav.lat, fav.lng], 15);
        });
        list.append(item);
    });
}

function getRoute(destLat, destLng) {
    const userLatLng = userMarker.getLatLng();
    const userLat = userLatLng.lat;
    const userLng = userLatLng.lng;

    $.ajax({
        url: `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${destLng},${destLat}`,
        data: {
            overview: 'full',
            geometries: 'geojson'
        },
        success: function(data) {
            if (data.routes && data.routes.length > 0) {
                const route = data.routes[0];
                drawRoute(route.geometry);
                const distance = (route.distance / 1000).toFixed(2); // km
                const duration = Math.round(route.duration / 60); // minutes
                $('#route-details').text(`Distance: ${distance} km, Time: ${duration} min`);
            }
        },
        error: function() {
            console.error('Error getting route');
        }
    });
}

// New function to calculate distance between two locations using Nominatim and Haversine formula
function calculateDistance(start, end) {
    // Get coordinates for start and end locations
    $.when(
        $.ajax({
            url: 'https://nominatim.openstreetmap.org/search',
            data: { q: start, format: 'json', limit: 1 }
        }),
        $.ajax({
            url: 'https://nominatim.openstreetmap.org/search',
            data: { q: end, format: 'json', limit: 1 }
        })
    ).done(function(startData, endData) {
        if (startData[0].length === 0 || endData[0].length === 0) {
            $('#distance-result').text('Could not find one or both locations.');
            return;
        }
        const startLat = parseFloat(startData[0][0].lat);
        const startLng = parseFloat(startData[0][0].lon);
        const endLat = parseFloat(endData[0][0].lat);
        const endLng = parseFloat(endData[0][0].lon);

        const distanceKm = haversineDistance(startLat, startLng, endLat, endLng);
        $('#distance-result').text(`Distance between "${start}" and "${end}" is ${distanceKm.toFixed(2)} km.`);
    }).fail(function() {
        $('#distance-result').text('Error calculating distance.');
    });
}

// Haversine formula to calculate distance between two lat/lng points in km
function haversineDistance(lat1, lon1, lat2, lon2) {
    function toRad(x) {
        return x * Math.PI / 180;
    }
    const R = 6371; // Earth radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}
