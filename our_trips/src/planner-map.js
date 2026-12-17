// The planner owns selection and markup; this module owns the Leaflet instance.
function createRvMap({ state, getCamps, getMapCenter, renderCampNav, openBottomSheet, escapeHtml }) {
    let map = null;
    let mapMarkers = [];
    let userLocationMarker = null;

    function show() {
        renderCampNav();
        renderMapLegend();
        if (!map) initMap();
        else map.invalidateSize();
        renderMapMarkers();
    }

    function initMap() {
        const { lat, lng } = getMapCenter();
        map = L.map('map', { zoomControl: false }).setView([lat, lng], 8);
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri'
        }).addTo(map);
    }

    function locateUser() {
        if (!map) return;
        if (!navigator.geolocation) {
            alert("Your browser does not support geolocation.");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                if (userLocationMarker) map.removeLayer(userLocationMarker);

                userLocationMarker = L.circleMarker([lat, lng], {
                    radius: 8, fillColor: "#3b82f6", color: "#ffffff", weight: 2, opacity: 1, fillOpacity: 0.9
                }).addTo(map).bindTooltip("You are here", { permanent: false, direction: 'top', offset: [0, -10] }).openTooltip();

                map.flyTo([lat, lng], 11, { animate: true, duration: 1 });
            },
            (error) => {
                alert("Location access denied or unavailable.");
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    }

    const createMapIcon = (colorClass, faClass) => L.divIcon({
        html: `<div class="w-8 h-8 rounded-full ${colorClass} text-white flex items-center justify-center shadow-lg border-2 border-white transform transition-transform hover:scale-110"><i class="fa-solid ${faClass}"></i></div>`,
        className: 'custom-pin', iconSize: [32, 32], iconAnchor: [16, 32]
    });

    function toggleMapCampFilter(index) {
        if (state.mapFilters.camps.includes(index)) {
            state.mapFilters.camps = state.mapFilters.camps.filter(c => c !== index);
        } else {
            state.mapFilters.camps.push(index);
        }
        renderCampNav();
        renderMapMarkers();
    }

    function toggleMapTypeFilter(typeId) {
        if (state.mapFilters.types.includes(typeId)) {
            state.mapFilters.types = state.mapFilters.types.filter(t => t !== typeId);
        } else {
            state.mapFilters.types.push(typeId);
        }
        renderMapLegend();
        renderMapMarkers();
    }

    function renderMapLegend() {
        const legend = document.getElementById('map-legend');
        if (!legend) return;
        const types = [
            { id: 'nature', label: 'Nature', color: 'bg-teal-500' },
            { id: 'action', label: 'Action', color: 'bg-orange-500' },
            { id: 'eats', label: 'Eats', color: 'bg-purple-500' }
        ];
        legend.innerHTML = types.map(t => {
            const isSelected = state.mapFilters.types.includes(t.id);
            const opacity = isSelected ? 'opacity-100 shadow-md' : 'opacity-40 grayscale';
            const bg = isSelected ? 'bg-slate-100' : 'bg-transparent';
            return `
                <button onclick="toggleMapTypeFilter('${t.id}')" class="px-3 py-1.5 rounded-full flex items-center gap-2 transition-all ${opacity} ${bg} hover:bg-slate-200 text-xs font-bold text-slate-700">
                    <span class="w-3 h-3 rounded-full ${t.color}"></span> <span class="hidden sm:inline">${t.label}</span>
                </button>
            `;
        }).join('');
    }

    function renderMapMarkers() {
        if (!map) return;
        mapMarkers.forEach(m => map.removeLayer(m));
        mapMarkers = [];
        const bounds = [];

        getCamps().forEach((camp, cIdx) => {
            if (!state.mapFilters.camps.includes(cIdx)) return;

            if (Number.isFinite(camp.campSite.lat) && Number.isFinite(camp.campSite.lng)) {
                const marker = L.marker([camp.campSite.lat, camp.campSite.lng], {
                    icon: createMapIcon('bg-blue-500', 'fa-home')
                }).addTo(map);
                marker.bindTooltip(escapeHtml(camp.campSite.name), { direction: 'top', offset: [0, -20] });
                bounds.push([camp.campSite.lat, camp.campSite.lng]);
                mapMarkers.push(marker);
            }

            camp.days.forEach((day, dIdx) => {
                ['optionA', 'optionB', 'optionC'].forEach((optKey) => {
                    const opt = day[optKey];
                    if (!opt) return;
                    const isNature = optKey === 'optionA';
                    const typeId = isNature ? 'nature' : 'action';
                    const optionChar = optKey.at(-1);

                    if (state.mapFilters.types.includes(typeId) && Number.isFinite(opt.lat) && Number.isFinite(opt.lng)) {
                        const marker = L.marker([opt.lat, opt.lng], {
                            icon: createMapIcon(isNature ? 'bg-teal-500' : 'bg-orange-500', isNature ? 'fa-leaf' : 'fa-bolt')
                        }).addTo(map);

                        marker.on('click', () => {
                            state.campIndex = cIdx;
                            state.dayIndex = dIdx;
                            state.option = optionChar;
                            state.gfEatIndex = 0;
                            openBottomSheet(opt, optionChar);
                        });
                        bounds.push([opt.lat, opt.lng]);
                        mapMarkers.push(marker);
                    }

                    if (state.mapFilters.types.includes('eats') && opt.gfEats) {
                        opt.gfEats.forEach((eat, gfIdx) => {
                            if (Number.isFinite(eat.lat) && Number.isFinite(eat.lng)) {
                                const marker = L.marker([eat.lat, eat.lng], { icon: createMapIcon('bg-purple-500', 'fa-shield-heart') }).addTo(map);
                                marker.on('click', () => {
                                    state.campIndex = cIdx;
                                    state.dayIndex = dIdx;
                                    state.option = optionChar;
                                    state.gfEatIndex = gfIdx;
                                    openBottomSheet(opt, optionChar);
                                });
                                bounds.push([eat.lat, eat.lng]);
                                mapMarkers.push(marker);
                            }
                        });
                    }
                });
            });
        });

        if (bounds.length > 0 && document.getElementById('bottom-sheet').classList.contains('translate-y-full')) {
            map.fitBounds(bounds, { padding: [40, 40] });
        }
    }

    return { show, refresh: renderMapMarkers, locateUser, toggleMapCampFilter, toggleMapTypeFilter };
}
