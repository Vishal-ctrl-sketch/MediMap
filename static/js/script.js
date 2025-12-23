let map;
let infoWindow;
let directionsService;
let directionsRenderer;
let userLocation;

// Maps for different pages
let hospitalMap, medicalMap, vetMap;
let hospitalDirections, medicalDirections, vetDirections;

// Global variable for our Custom Label Class
let RotatedLabel;

// Store graph lines separately for each page
let graphStorage = {
    'home': [],
    'hospital': [],
    'medical': [],
    'vet': []
};

// State for Source/Destination Selection
let selectionState = {
    step: 0,           // 0 = Select Source, 1 = Select Destination
    sourceNode: null,  // Index: 0=User, 1=Place1, 2=Place2...
    destNode: null
};

document.addEventListener('DOMContentLoaded', function () {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');
            showPage(page);
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });

    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', function (e) {
            e.preventDefault();
            alert('Thank you for your message! We will get back to you soon.');
            this.reset();
        });
    }

    const searchBtn = document.getElementById('search-btn');
    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            const input = document.getElementById('manual-location');
            const address = input.value;
            if (address) {
                geocodeAddress(address);
            }
        });
    }

    setTimeout(() => {
        if (!window.google || !window.google.maps) {
            const status = document.getElementById('status');
            if (status && status.innerText === "Please enter your location above.") {
                status.innerText = "Error: Google Maps API failed to load. Please check your API key and internet connection.";
                status.style.color = "red";
            }
        }
    }, 3000);
});

let activePage = 'home'; 

function showPage(pageName) {
    activePage = pageName;
    const pages = document.querySelectorAll('.page-content');
    pages.forEach(page => page.style.display = 'none');

    const selectedPage = document.getElementById(pageName + '-page');
    if (selectedPage) {
        selectedPage.style.display = 'flex';
        if (pageName === 'home' && map) google.maps.event.trigger(map, 'resize');
        if (pageName === 'hospital' && !hospitalMap) initHospitalPage();
        if (pageName === 'medical' && !medicalMap) initMedicalPage();
        if (pageName === 'vet' && !vetMap) initVetPage();
    }
}

function geocodeAddress(address) {
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ 'address': address }, (results, status) => {
        if (status === 'OK') {
            userLocation = results[0].geometry.location;

            const mapDiv = document.getElementById("map");
            mapDiv.style.display = "block";
            google.maps.event.trigger(map, 'resize');

            map.setCenter(userLocation);
            map.setZoom(13);

            infoWindow.setPosition(userLocation);
            infoWindow.setContent("You are here");
            infoWindow.open(map);

            new google.maps.Marker({
                map: map,
                position: userLocation,
                title: "Your Location",
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 10,
                    fillColor: "#4285F4",
                    fillOpacity: 1,
                    strokeWeight: 2,
                    strokeColor: "white",
                }
            });

            hospitalMap = null;
            medicalMap = null;
            vetMap = null;

            document.getElementById('status').innerText = "Location set: " + address;
            findPlacesStandard(userLocation, 'hospital', map, 'hospital-list', 'status', directionsRenderer, 5, 'home');
        } else {
            alert('Geocode was not successful for the following reason: ' + status);
        }
    });
}

// 1. Initialize Map
window.initMap = function () {
    console.log("initMap called");
    
    // --- DEFINE CUSTOM ROTATED LABEL CLASS ---
    RotatedLabel = class extends google.maps.OverlayView {
        constructor(position, text, map, rotation) {
            super();
            this.position = position;
            this.text = text;
            this.rotation = rotation;
            this.div = null;
            this.setMap(map);
        }

        onAdd() {
            this.div = document.createElement('div');
            this.div.style.position = 'absolute';
            this.div.innerHTML = this.text;
            
            this.div.style.color = "#c0392b"; 
            this.div.style.fontWeight = "bold";
            this.div.style.fontSize = "14px"; 
            this.div.style.fontFamily = "Arial, sans-serif";
            this.div.style.whiteSpace = "nowrap";
            this.div.style.pointerEvents = "none"; 
            
            this.div.style.backgroundColor = "rgba(255, 255, 255, 0.85)";
            this.div.style.padding = "2px 6px";
            this.div.style.borderRadius = "4px";
            this.div.style.border = "1px solid #ddd";
            
            // FIX: Ensure high Z-Index so label is ON TOP of red lines
            this.div.style.zIndex = "2000"; 
            
            this.div.style.transform = `translate(-50%, -50%) rotate(${this.rotation}deg)`;
            
            const panes = this.getPanes();
            // FIX: Use floatPane (highest layer) instead of overlayLayer
            panes.floatPane.appendChild(this.div);
        }

        draw() {
            const projection = this.getProjection();
            if (!projection || !this.position) return;
            const xy = projection.fromLatLngToDivPixel(this.position);
            this.div.style.left = xy.x + 'px';
            this.div.style.top = xy.y + 'px';
        }

        onRemove() {
            if (this.div) {
                this.div.parentNode.removeChild(this.div);
                this.div = null;
            }
        }
    };
    // ----------------------------------------

    const mapOptions = {
        zoom: 2,
        center: { lat: 20, lng: 0 },
        mapTypeControl: false,
    };

    map = new google.maps.Map(document.getElementById("map"), mapOptions);

    infoWindow = new google.maps.InfoWindow();
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer({
        suppressMarkers: true 
    });
    directionsRenderer.setMap(map);

    document.getElementById('status').innerText = "Please enter your location above.";
};

function findPlacesStandard(location, typeOrTypes, mapInstance, listId, statusId, directionsInstance, limit = 5, pageKey) {
    clearGraph(pageKey);

    const request = {
        location: location,
        radius: '5000', 
    };

    if (Array.isArray(typeOrTypes)) {
        request.keyword = typeOrTypes.join(' ');
    } else {
        request.type = typeOrTypes;
    }

    const service = new google.maps.places.PlacesService(mapInstance);

    service.nearbySearch(request, (results, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {
            calculateDistances(location, results, mapInstance, listId, statusId, directionsInstance, limit, pageKey);
        } else {
            document.getElementById(statusId).innerText = "No locations found or API Error.";
        }
    });
}

function calculateDistances(origin, places, mapInstance, listId, statusId, directionsInstance, limit, pageKey) {
    const destinations = places.map(p => p.geometry.location);
    const service = new google.maps.DistanceMatrixService();

    service.getDistanceMatrix(
        {
            origins: [origin],
            destinations: destinations,
            travelMode: google.maps.TravelMode.DRIVING,
        },
        (response, status) => {
            if (status !== "OK" || !response) {
                console.warn("Distance Matrix failed:", status);
                return;
            }

            const row = response.rows[0];
            const placeData = places.map((place, i) => {
                let distText = "N/A";
                let distVal = 99999999;
                let durText = "N/A";

                if (row.elements[i] && row.elements[i].status === "OK") {
                    distText = row.elements[i].distance.text;
                    distVal = row.elements[i].distance.value;
                    durText = row.elements[i].duration.text;
                }

                return {
                    name: place.name,
                    location: place.geometry.location,
                    address: place.vicinity,
                    distanceText: distText,
                    distanceValue: distVal,
                    durationText: durText
                };
            });

            placeData.sort((a, b) => a.distanceValue - b.distanceValue);
            const topPlaces = placeData.slice(0, limit);

            displayPlaces(topPlaces, mapInstance, listId, statusId, directionsInstance, pageKey);
            drawGraphEdges(origin, topPlaces, mapInstance, pageKey);
        }
    );
}

// Function to visualize the Graph with COLLISION DETECTION
function drawGraphEdges(origin, places, mapInstance, pageKey) {
    clearGraph(pageKey);
    
    // Store positions of labels we have already drawn to check for overlaps
    let placedLabelsPositions = [];

    // Helper function to draw an edge and label safely
    function createEdgeAndLabel(startPos, endPos, text, color) {
        // 1. Draw Line
        const line = new google.maps.Polyline({
            path: [startPos, endPos],
            geodesic: true,
            strokeColor: color, // Purple for all edges
            strokeOpacity: 0.6,
            strokeWeight: 2,
            // FIX: Single arrow in the center (50%)
            icons: [{
                icon: { 
                    path: google.maps.SymbolPath.FORWARD_OPEN_ARROW, 
                    scale: 2 
                },
                offset: '50%' 
            }],
            map: mapInstance
        });
        if(graphStorage[pageKey]) graphStorage[pageKey].push(line);

        // 2. Calculate Heading & Base Rotation
        const heading = google.maps.geometry.spherical.computeHeading(startPos, endPos);
        let rotation = heading - 90;
        if (rotation < -90 || rotation > 90) rotation += 180;

        // 3. Overlap Avoidance Algorithm
        let attempts = [0.5, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7];
        let finalPosition = null;

        for (let i = 0; i < attempts.length; i++) {
            const ratio = attempts[i];
            const candidatePos = google.maps.geometry.spherical.interpolate(startPos, endPos, ratio);
            
            let collision = false;
            for (let j = 0; j < placedLabelsPositions.length; j++) {
                const dist = google.maps.geometry.spherical.computeDistanceBetween(candidatePos, placedLabelsPositions[j]);
                if (dist < 200) { 
                    collision = true;
                    break;
                }
            }

            if (!collision) {
                finalPosition = candidatePos;
                break; 
            }
        }

        if (!finalPosition) {
             finalPosition = google.maps.geometry.spherical.interpolate(startPos, endPos, 0.5);
        }
        placedLabelsPositions.push(finalPosition);

        // 4. Create Label
        if (RotatedLabel) {
            const labelOverlay = new RotatedLabel(finalPosition, text, mapInstance, rotation);
            if(graphStorage[pageKey]) graphStorage[pageKey].push(labelOverlay);
        }
    }

    // A. Draw Edges from User to Places (Star Topology)
    places.forEach((place) => {
        createEdgeAndLabel(origin, place.location, place.distanceText, "#8e44ad");
    });

    // B. Connect the Hospitals Sequentially (Chain Topology)
    for (let i = 0; i < places.length - 1; i++) {
        const startNode = places[i].location;
        const endNode = places[i+1].location;
        
        // Approximate distance text for the graph visual
        const distMeters = google.maps.geometry.spherical.computeDistanceBetween(startNode, endNode);
        const distText = (distMeters / 1000).toFixed(1) + " km";

        createEdgeAndLabel(startNode, endNode, distText, "#8e44ad");
    }
}

function clearGraph(pageKey) {
    if (graphStorage[pageKey]) {
        graphStorage[pageKey].forEach(el => el.setMap(null));
        graphStorage[pageKey] = [];
    }
}

// Handle Pin Clicking for Selection
function handlePinSelection(nodeIndex, places, mapInstance, statusId) {
    const statusEl = document.getElementById(statusId);

    // Step 0: Select Source
    if (selectionState.step === 0) {
        selectionState.sourceNode = nodeIndex;
        selectionState.step = 1;
        
        statusEl.innerText = `Source Set: Node ${nodeIndex === 0 ? 'User' : nodeIndex}. Click another pin for Destination.`;
        statusEl.style.color = "green";
        
    // Step 1: Select Destination & Solve
    } else if (selectionState.step === 1) {
        selectionState.destNode = nodeIndex;
        selectionState.step = 0; // Reset for next time

        statusEl.innerText = `Calculating path: ${selectionState.sourceNode} → ${nodeIndex}...`;
        statusEl.style.color = "blue";

        // Call Backend
        solveDijkstraBackend(userLocation, places, selectionState.sourceNode, selectionState.destNode, mapInstance, statusId);
    }
}


function displayPlaces(places, mapInstance, listId, statusId, directionsInstance, pageKey) {
    const list = document.getElementById(listId);
    const status = document.getElementById(statusId);

    // Reset selection state when list refreshes
    selectionState = { step: 0, sourceNode: null, destNode: null };
    status.innerText = `Found ${places.length} locations. Click two pins to find the shortest path.`;

    list.innerHTML = '';

    const bounds = new google.maps.LatLngBounds();
    if (userLocation) {
        bounds.extend(userLocation);
    }

    places.forEach((place, index) => {
        const li = document.createElement('li');
        li.className = 'hospital-item';
        
        const routeInfoId = `route-info-${listId}-${index}`;
        const distId = `dist-${listId}-${index}`;
        const durId = `dur-${listId}-${index}`;
        const stepsId = `steps-${listId}-${index}`;

        li.innerHTML = `
            <div class="hospital-name">${index + 1}. ${place.name}</div>
            <div class="hospital-info">
                📍 ${place.address}<br>
                🚗 ${place.distanceText} (${place.durationText})
            </div>
            <div class="route-info" id="${routeInfoId}" style="display: none;">
                <div class="route-details">
                    <div id="${stepsId}" class="route-steps"></div>
                </div>
            </div>
        `;

        // Click on List Item acts as selecting that pin
        li.addEventListener('click', () => {
             // Node Index: 0 is User, 1 is First Place...
             handlePinSelection(index + 1, places, mapInstance, statusId);
        });

        list.appendChild(li);

        const marker = new google.maps.Marker({
            map: mapInstance,
            position: place.location,
            title: place.name,
            label: (index + 1).toString()
        });

        // Click on Marker also acts as selection
        marker.addListener('click', () => {
            handlePinSelection(index + 1, places, mapInstance, statusId);
        });
    });

    if (places.length > 0) {
        const extendPoint = new google.maps.LatLngBounds();
        places.forEach(p => extendPoint.extend(p.location));
        extendPoint.extend(userLocation);
        mapInstance.fitBounds(extendPoint);
    }
}

// Updated Solver to accept dynamic Source and Dest
function solveDijkstraBackend(origin, places, srcIndex, dstIndex, mapInstance, statusId) {
    // 1. Build the Adjacency Matrix
    const numNodes = places.length + 1;
    let matrix = Array(numNodes).fill(0).map(() => Array(numNodes).fill(0));

    // Fill User -> Place distances
    places.forEach((p, i) => {
        const dist = p.distanceValue; 
        matrix[0][i+1] = dist;
        matrix[i+1][0] = dist; 
    });

    // Fill Place -> Place distances
    for (let i = 0; i < places.length - 1; i++) {
        const from = places[i].location;
        const to = places[i+1].location;
        const dist = Math.round(google.maps.geometry.spherical.computeDistanceBetween(from, to));
        
        // DIRECTED: i+1 -> i+2
        matrix[i+1][i+2] = dist;
    }

    // 2. Send to Node.js Server (Port 3000)
    // Use 127.0.0.1 to avoid localhost ambiguity
    fetch('http://127.0.0.1:3000/calculate-path', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            numNodes: numNodes,
            source: srcIndex,
            dest: dstIndex,
            adjacencyMatrix: matrix
        })
    })
    .then(response => response.json())
    .then(data => {
        const pathIndices = data.path; 
        document.getElementById(statusId).innerText = `Shortest Path: ${pathIndices.join(" → ")}`;
        document.getElementById(statusId).style.color = "#c0392b";

        highlightBackendPath(pathIndices, origin, places, mapInstance);
    })
    .catch(err => {
        console.error("Backend Error:", err);
        document.getElementById(statusId).innerText = "Error connecting to backend";
    });
}

let activeBackendLine = null;

function highlightBackendPath(indices, origin, places, mapInstance) {
    if (activeBackendLine) activeBackendLine.setMap(null); 

    const pathCoordinates = indices.map(i => {
        if (i === 0) return origin;
        return places[i - 1].location;
    });

    activeBackendLine = new google.maps.Polyline({
        path: pathCoordinates,
        geodesic: true,
        strokeColor: "#e74c3c", // Bright Red for the result
        strokeOpacity: 1.0,
        strokeWeight: 4,
        zIndex: 999, // Highlight is high, but Label is higher (2000)
        // FIX: Single Arrow in Center, no repeat
        icons: [{
            icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2 },
            offset: '50%'
        }],
        map: mapInstance
    });
}

function getRoute(origin, destination, directionsInstance, infoId, distId, durId, stepsId, listId) {
    directionsService.route(
        {
            origin: origin,
            destination: destination,
            travelMode: google.maps.TravelMode.DRIVING,
        },
        (response, status) => {
            if (status === "OK") {
                directionsInstance.setDirections(response);
            } 
        }
    );
}

// Initializers
function initHospitalPage() {
    if (!userLocation) return;
    const mapDiv = document.getElementById("hospital-map");
    mapDiv.style.display = "block";
    hospitalMap = new google.maps.Map(mapDiv, { center: userLocation, zoom: 14, mapTypeControl: false });
    hospitalDirections = new google.maps.DirectionsRenderer({suppressMarkers: true});
    hospitalDirections.setMap(hospitalMap);
    new google.maps.Marker({ position: userLocation, map: hospitalMap, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285F4", fillOpacity: 1, strokeWeight: 2, strokeColor: "white" } });
    findPlacesStandard(userLocation, 'hospital', hospitalMap, 'hospital-list-page', 'hospital-status', hospitalDirections, 5, 'hospital');
}

function initMedicalPage() {
    if (!userLocation) return;
    const mapDiv = document.getElementById("medical-map");
    mapDiv.style.display = "block";
    medicalMap = new google.maps.Map(mapDiv, { center: userLocation, zoom: 14, mapTypeControl: false });
    medicalDirections = new google.maps.DirectionsRenderer({suppressMarkers: true});
    medicalDirections.setMap(medicalMap);
    new google.maps.Marker({ position: userLocation, map: medicalMap, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285F4", fillOpacity: 1, strokeWeight: 2, strokeColor: "white" } });
    findPlacesStandard(userLocation, ['doctor', 'health'], medicalMap, 'medical-list', 'medical-status', medicalDirections, 5, 'medical');
}

function initVetPage() {
    if (!userLocation) return;
    const mapDiv = document.getElementById("vet-map");
    mapDiv.style.display = "block";
    vetMap = new google.maps.Map(mapDiv, { center: userLocation, zoom: 14, mapTypeControl: false });
    vetDirections = new google.maps.DirectionsRenderer({suppressMarkers: true});
    vetDirections.setMap(vetMap);
    new google.maps.Marker({ position: userLocation, map: vetMap, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285F4", fillOpacity: 1, strokeWeight: 2, strokeColor: "white" } });
    findPlacesStandard(userLocation, 'veterinary_care', vetMap, 'vet-list', 'vet-status', vetDirections, 5, 'vet');
}