// Camera Mapping Tool - UIManager
// Manages the sidebar: pin list, properties panel, modals, selection state

(function() {
    'use strict';

    const CMT = window.CMT;

    class UIManager {
        constructor(pinManager, connectionManager, buildingManager) {
            this.pinManager = pinManager;
            this.connectionManager = connectionManager;
            this.buildingManager = buildingManager;

            this.elements = {
                pinList: document.getElementById('pinList'),
                propertiesSection: document.getElementById('propertiesSection'),
                pinName: document.getElementById('pinName'),
                cameraModel: document.getElementById('cameraModel'),
                cameraModelRow: document.getElementById('cameraModelRow'),
                cameraPrice: document.getElementById('cameraPrice'),
                cameraPriceRow: document.getElementById('cameraPriceRow'),
                installCost: document.getElementById('installCost'),
                installCostRow: document.getElementById('installCostRow'),
                linkedDrop: document.getElementById('linkedDrop'),
                linkedDropRow: document.getElementById('linkedDropRow'),
                fovAngle: document.getElementById('fovAngle'),
                fovAngleRow: document.getElementById('fovAngleRow'),
                fovSpread: document.getElementById('fovSpread'),
                fovSpreadRow: document.getElementById('fovSpreadRow'),
                fovRange: document.getElementById('fovRange'),
                fovRangeRow: document.getElementById('fovRangeRow'),
                pinPhase: document.getElementById('pinPhase'),
                pinPhaseRow: document.getElementById('pinPhaseRow'),
                customColor: document.getElementById('customColor'),
                customColorRow: document.getElementById('customColorRow'),
                customWidth: document.getElementById('customWidth'),
                customWidthRow: document.getElementById('customWidthRow'),
                customHeight: document.getElementById('customHeight'),
                customHeightRow: document.getElementById('customHeightRow'),
                customRotation: document.getElementById('customRotation'),
                customRotationRow: document.getElementById('customRotationRow'),
                deletePinBtn: document.getElementById('deletePinBtn'),
                confirmModal: document.getElementById('confirmModal'),
                confirmTitle: document.getElementById('confirmTitle'),
                confirmMessage: document.getElementById('confirmMessage'),
                confirmYes: document.getElementById('confirmYes'),
                confirmNo: document.getElementById('confirmNo')
            };

            this.currentSelection = null; // { type: 'pin' | 'connection', data: ... }

            this.init();
        }

        init() {
            this.populateCameraModelDropdown();
            this.elements.pinName.addEventListener('change', () => this.handleNameChange());
            this.elements.cameraModel.addEventListener('change', () => this.handleModelChange());
            this.elements.cameraPrice.addEventListener('change', () => this.handlePriceChange());
            this.elements.installCost.addEventListener('change', () => this.handleInstallCostChange());
            this.elements.linkedDrop.addEventListener('change', () => this.handleLinkedDropChange());
            this.elements.fovAngle.addEventListener('input', () => this.handleFovChange());
            this.elements.fovSpread.addEventListener('input', () => this.handleFovChange());
            this.elements.fovRange.addEventListener('input', () => this.handleFovChange());
            this.elements.pinPhase.addEventListener('change', () => this.handlePhaseChange());
            this.elements.customColor.addEventListener('input', () => this.handleCustomColorChange());
            this.elements.customWidth.addEventListener('change', () => this.handleCustomSizeChange());
            this.elements.customHeight.addEventListener('change', () => this.handleCustomSizeChange());
            this.elements.customRotation.addEventListener('input', () => this.handleCustomRotationChange());
            this.elements.deletePinBtn.addEventListener('click', () => this.handleDeleteClick());
            this.elements.confirmNo.addEventListener('click', () => this.hideConfirmModal());

            // Add keyboard shortcut for delete
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    if (this.buildingManager && this.buildingManager.hasPendingPoints()) {
                        this.buildingManager.cancelPending();
                    }
                    if (this.buildingManager && this.buildingManager.rectOrigin) {
                        this.buildingManager.cancelRect();
                    }
                    return;
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    // Don't trigger if user is typing in an input
                    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
                    if (this.currentSelection) {
                        e.preventDefault();
                        this.handleDeleteClick();
                    }
                }
            });
        }

        updatePinList(pins, connections) {
            const buildings = this.buildingManager ? this.buildingManager.buildings : [];
            const hasItems = pins.length > 0 || connections.length > 0 || buildings.length > 0;

            if (!hasItems) {
                this.elements.pinList.innerHTML = '<p class="empty-message">No pins added yet</p>';
                return;
            }

            const drops = pins.filter(p => p.type === 'drop');
            const cameras = pins.filter(p => p.type === 'camera');
            const existingCameras = pins.filter(p => p.type === 'existing-camera');
            const switches = pins.filter(p => p.type === 'switch');
            const nvrs = pins.filter(p => p.type === 'nvr');
            const accessControls = pins.filter(p => p.type === 'access-control');
            const existingAccessControls = pins.filter(p => p.type === 'existing-access-control');
            const customs = pins.filter(p => p.type === 'custom');

            let html = '';

            if (buildings.length > 0) {
                html += '<div class="pin-group-label" style="color: #06b6d4; font-size: 0.75rem; margin-bottom: 0.25rem;">Buildings</div>';
                buildings.forEach(building => {
                    const pinsInBuilding = pins.filter(p =>
                        this.buildingManager.pointInPolygon(p.x, p.y, building.points)
                    ).length;
                    html += this.createBuildingListItem(building, pinsInBuilding);
                });
            }

            if (drops.length > 0) {
                html += '<div class="pin-group-label" style="color: #3b82f6; font-size: 0.75rem; margin-bottom: 0.25rem;">Network Drops</div>';
                drops.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (cameras.length > 0) {
                html += '<div class="pin-group-label" style="color: #ef4444; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">New Cameras</div>';
                cameras.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (existingCameras.length > 0) {
                html += '<div class="pin-group-label" style="color: #22c55e; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">Existing Cameras</div>';
                existingCameras.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (switches.length > 0) {
                html += '<div class="pin-group-label" style="color: #8b5cf6; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">Switches</div>';
                switches.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (nvrs.length > 0) {
                html += '<div class="pin-group-label" style="color: #f59e0b; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">NVRs</div>';
                nvrs.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (accessControls.length > 0) {
                html += '<div class="pin-group-label" style="color: #ef4444; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">New Access Control</div>';
                accessControls.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (existingAccessControls.length > 0) {
                html += '<div class="pin-group-label" style="color: #22c55e; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">Existing Access Control</div>';
                existingAccessControls.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (customs.length > 0) {
                html += '<div class="pin-group-label" style="color: #38bdf8; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">Custom Items</div>';
                customs.forEach(pin => { html += this.createPinListItem(pin); });
            }

            if (connections.length > 0) {
                html += '<div class="pin-group-label" style="color: #f59e0b; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">Connections</div>';
                connections.forEach(conn => { html += this.createConnectionListItem(conn); });

                const antennas = this.connectionManager.getUniqueAntennas();
                if (antennas.length > 0) {
                    html += '<div class="pin-group-label" style="color: #f97316; font-size: 0.75rem; margin-top: 0.5rem; margin-bottom: 0.25rem;">PtP Antennas</div>';
                    antennas.forEach(ant => { html += this.createAntennaListItem(ant); });
                }
            }

            this.elements.pinList.innerHTML = html;

            // Add click handlers for pins
            this.elements.pinList.querySelectorAll('.pin-list-item').forEach(item => {
                item.addEventListener('click', () => {
                    this.connectionManager.deselectAll();
                    if (this.buildingManager) this.buildingManager.deselectAll();
                    this.pinManager.selectPin(item.dataset.id);
                });
            });

            // Add click handlers for connections
            this.elements.pinList.querySelectorAll('.connection-list-item').forEach(item => {
                item.addEventListener('click', () => {
                    this.pinManager.deselectAll();
                    if (this.buildingManager) this.buildingManager.deselectAll();
                    this.connectionManager.selectConnection(item.dataset.id);
                });
            });

            // Add click handlers for buildings
            this.elements.pinList.querySelectorAll('.building-list-item').forEach(item => {
                item.addEventListener('click', () => {
                    this.pinManager.deselectAll();
                    this.connectionManager.deselectAll();
                    this.buildingManager.selectBuilding(item.dataset.id);
                });
            });

            // Update selected state
            if (this.pinManager.selectedPin) {
                const selectedItem = this.elements.pinList.querySelector(`.pin-list-item[data-id="${this.pinManager.selectedPin.id}"]`);
                if (selectedItem) selectedItem.classList.add('selected');
            }
            if (this.connectionManager.selectedConnection) {
                const selectedItem = this.elements.pinList.querySelector(`.connection-list-item[data-id="${this.connectionManager.selectedConnection.id}"]`);
                if (selectedItem) selectedItem.classList.add('selected');
            }
            if (this.buildingManager && this.buildingManager.selectedBuilding) {
                const selectedItem = this.elements.pinList.querySelector(`.building-list-item[data-id="${this.buildingManager.selectedBuilding.id}"]`);
                if (selectedItem) selectedItem.classList.add('selected');
            }
        }

        createPinListItem(pin) {
            let typeLabel;
            if (pin.type === 'drop') typeLabel = 'Network Drop';
            else if (pin.type === 'switch') typeLabel = `Switch ($${pin.price})`;
            else if (pin.type === 'nvr') typeLabel = `NVR ($${pin.price})`;
            else if (pin.type === 'existing-camera') typeLabel = `Existing Camera ($${pin.price})`;
            else if (pin.type === 'access-control') typeLabel = `Access Control ($${pin.price})`;
            else if (pin.type === 'existing-access-control') typeLabel = `Existing Access Control`;
            else if (pin.type === 'custom') typeLabel = `Custom ($${pin.price || 0})`;
            else {
                const total = (pin.price || 0) + (pin.installCost || 0);
                typeLabel = pin.model ? `${pin.model} ($${total})` : `Camera ($${total})`;
            }

            let iconSvg;
            if (pin.type === 'drop') {
                iconSvg = `
                    <svg viewBox="0 0 24 32" style="width: 16px; height: 16px;">
                        <path d="M12 0C5.4 0 0 5.4 0 12c0 7.2 12 20 12 20s12-12.8 12-20c0-6.6-5.4-12-12-12z" fill="#3b82f6"/>
                    </svg>
                `;
            } else if (pin.type === 'existing-camera') {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="2" y="6" width="16" height="12" rx="2" fill="#22c55e"/>
                        <path d="M18 9 L22 7 L22 17 L18 15 Z" fill="#22c55e"/>
                    </svg>
                `;
            } else if (pin.type === 'switch') {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="2" y="7" width="20" height="10" rx="2" fill="#8b5cf6"/>
                    </svg>
                `;
            } else if (pin.type === 'nvr') {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="3" y="4" width="18" height="16" rx="2" fill="#f59e0b"/>
                    </svg>
                `;
            } else if (pin.type === 'access-control') {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="3" y="2" width="18" height="20" rx="2" fill="#ef4444"/>
                    </svg>
                `;
            } else if (pin.type === 'existing-access-control') {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="3" y="2" width="18" height="20" rx="2" fill="#22c55e"/>
                    </svg>
                `;
            } else if (pin.type === 'custom') {
                const c = pin.color || '#38bdf8';
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="2" y="6" width="20" height="12" rx="3" fill="${c}"/>
                    </svg>
                `;
            } else {
                iconSvg = `
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <rect x="2" y="6" width="16" height="12" rx="2" fill="#ef4444"/>
                        <path d="M18 9 L22 7 L22 17 L18 15 Z" fill="#ef4444"/>
                    </svg>
                `;
            }

            return `
                <div class="pin-list-item" data-id="${pin.id}">
                    ${iconSvg}
                    <div class="pin-info">
                        <div>${pin.name}</div>
                        <div class="pin-type">${typeLabel}</div>
                    </div>
                </div>
            `;
        }

        createConnectionListItem(conn) {
            return `
                <div class="connection-list-item" data-id="${conn.id}">
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <line x1="4" y1="12" x2="20" y2="12" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
                        <circle cx="4" cy="12" r="3" fill="#f59e0b"/>
                        <circle cx="20" cy="12" r="3" fill="#f59e0b"/>
                    </svg>
                    <div class="pin-info">
                        <div>${conn.name}</div>
                        <div class="pin-type">Point-to-Point</div>
                    </div>
                </div>
            `;
        }

        createAntennaListItem(antenna) {
            return `
                <div class="antenna-list-item" style="opacity: 0.85;">
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <circle cx="12" cy="12" r="5" fill="none" stroke="#f97316" stroke-width="2"/>
                        <circle cx="12" cy="12" r="2" fill="#f97316"/>
                    </svg>
                    <div class="pin-info">
                        <div>${antenna.name}</div>
                        <div class="pin-type">PtP Antenna</div>
                    </div>
                </div>
            `;
        }

        createBuildingListItem(building, pinCount) {
            return `
                <div class="building-list-item" data-id="${building.id}">
                    <svg viewBox="0 0 24 24" style="width: 16px; height: 16px;">
                        <polygon points="4,4 20,4 20,20 4,20" fill="none" stroke="#06b6d4" stroke-width="2"/>
                    </svg>
                    <div class="pin-info">
                        <div>${building.name}</div>
                        <div class="pin-type">${pinCount} pin${pinCount !== 1 ? 's' : ''}</div>
                    </div>
                </div>
            `;
        }

        showBuildingProperties(building) {
            this.currentSelection = building ? { type: 'building', data: building } : null;

            if (!building) {
                if (!this.pinManager.selectedPin && !this.connectionManager.selectedConnection) {
                    this.elements.propertiesSection.style.display = 'none';
                }
                return;
            }

            this.elements.propertiesSection.style.display = 'block';
            this.elements.pinName.value = building.name;
            this.elements.cameraModelRow.style.display = 'none';
            this.elements.cameraPriceRow.style.display = 'none';
            this.elements.installCostRow.style.display = 'none';
            this.elements.linkedDropRow.style.display = 'none';
            this.elements.fovAngleRow.style.display = 'none';
            this.elements.fovSpreadRow.style.display = 'none';
            this.elements.fovRangeRow.style.display = 'none';
            this.elements.pinPhaseRow.style.display = 'none';
            this.elements.customColorRow.style.display = 'none';
            this.elements.customWidthRow.style.display = 'none';
            this.elements.customHeightRow.style.display = 'none';
            this.elements.customRotationRow.style.display = 'none';

            this.elements.pinList.querySelectorAll('.pin-list-item, .connection-list-item, .building-list-item').forEach(item => {
                const isSelected = item.dataset.id === building.id;
                item.classList.toggle('selected', isSelected);
                if (isSelected) {
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }

        showPinProperties(pin) {
            console.log('showPinProperties called with pin:', pin);
            this.currentSelection = pin ? { type: 'pin', data: pin } : null;

            if (!pin) {
                if (!this.connectionManager.selectedConnection) {
                    this.elements.propertiesSection.style.display = 'none';
                }
                return;
            }

            console.log('Showing properties section');
            this.elements.propertiesSection.style.display = 'block';
            this.elements.pinName.value = pin.name;

            // Phase dropdown (shown for all pin types)
            this.elements.pinPhaseRow.style.display = 'block';
            this.updatePhaseOptions(pin);

            // Default: hide custom-pin rows; enable for type==='custom' below
            this.elements.customColorRow.style.display = 'none';
            this.elements.customWidthRow.style.display = 'none';
            this.elements.customHeightRow.style.display = 'none';
            this.elements.customRotationRow.style.display = 'none';

            if (CMT.isCameraType(pin.type)) {
                this.elements.cameraModelRow.style.display = pin.type === 'camera' ? 'block' : 'none';
                this.elements.cameraPriceRow.style.display = 'block';
                this.elements.installCostRow.style.display = (pin.type === 'camera' && pin.model) ? 'block' : 'none';
                this.elements.linkedDropRow.style.display = 'block';
                this.elements.fovAngleRow.style.display = 'block';
                this.elements.fovSpreadRow.style.display = 'block';
                this.elements.fovRangeRow.style.display = 'block';

                if (pin.type === 'camera') {
                    this.elements.cameraModel.value = pin.model || '';
                }
                this.elements.cameraPrice.value = pin.price;
                this.elements.installCost.value = pin.installCost || 0;
                this.elements.fovAngle.value = pin.fovAngle;
                this.elements.fovSpread.value = pin.fovSpread;
                this.elements.fovRange.value = pin.fovRange;

                this.updateLinkedDropOptions(pin);
            } else if (pin.type === 'switch' || pin.type === 'nvr' || pin.type === 'access-control') {
                this.elements.cameraModelRow.style.display = 'none';
                this.elements.cameraPriceRow.style.display = 'block';
                this.elements.installCostRow.style.display = 'none';
                this.elements.cameraPrice.value = pin.price;
                this.elements.linkedDropRow.style.display = 'none';
                this.elements.fovAngleRow.style.display = 'none';
                this.elements.fovSpreadRow.style.display = 'none';
                this.elements.fovRangeRow.style.display = 'none';
            } else if (pin.type === 'custom') {
                this.elements.cameraModelRow.style.display = 'none';
                this.elements.cameraPriceRow.style.display = 'block';
                this.elements.installCostRow.style.display = 'none';
                this.elements.linkedDropRow.style.display = 'none';
                this.elements.fovAngleRow.style.display = 'none';
                this.elements.fovSpreadRow.style.display = 'none';
                this.elements.fovRangeRow.style.display = 'none';
                this.elements.customColorRow.style.display = 'block';
                this.elements.customWidthRow.style.display = 'block';
                this.elements.customHeightRow.style.display = 'block';
                this.elements.customRotationRow.style.display = 'block';
                this.elements.cameraPrice.value = pin.price;
                this.elements.customColor.value = pin.color || '#38bdf8';
                this.elements.customWidth.value = pin.width || 60;
                this.elements.customHeight.value = pin.height || 40;
                this.elements.customRotation.value = pin.rotation || 0;
            } else {
                this.elements.cameraModelRow.style.display = 'none';
                this.elements.cameraPriceRow.style.display = 'none';
                this.elements.installCostRow.style.display = 'none';
                this.elements.linkedDropRow.style.display = 'none';
                this.elements.fovAngleRow.style.display = 'none';
                this.elements.fovSpreadRow.style.display = 'none';
                this.elements.fovRangeRow.style.display = 'none';
            }

            this.elements.pinList.querySelectorAll('.pin-list-item, .connection-list-item, .building-list-item').forEach(item => {
                const isSelected = item.dataset.id === pin.id;
                item.classList.toggle('selected', isSelected);
                if (isSelected) {
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }

        showConnectionProperties(connection) {
            this.currentSelection = connection ? { type: 'connection', data: connection } : null;

            if (!connection) {
                if (!this.pinManager.selectedPin) {
                    this.elements.propertiesSection.style.display = 'none';
                }
                return;
            }

            this.elements.propertiesSection.style.display = 'block';
            this.elements.pinName.value = connection.name;
            this.elements.cameraModelRow.style.display = 'none';
            this.elements.cameraPriceRow.style.display = 'none';
            this.elements.installCostRow.style.display = 'none';
            this.elements.linkedDropRow.style.display = 'none';
            this.elements.fovAngleRow.style.display = 'none';
            this.elements.fovSpreadRow.style.display = 'none';
            this.elements.fovRangeRow.style.display = 'none';
            this.elements.pinPhaseRow.style.display = 'none';
            this.elements.customColorRow.style.display = 'none';
            this.elements.customWidthRow.style.display = 'none';
            this.elements.customHeightRow.style.display = 'none';
            this.elements.customRotationRow.style.display = 'none';

            this.elements.pinList.querySelectorAll('.pin-list-item, .connection-list-item, .building-list-item').forEach(item => {
                const isSelected = item.dataset.id === connection.id;
                item.classList.toggle('selected', isSelected);
                if (isSelected) {
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }

        populateCameraModelDropdown() {
            const select = this.elements.cameraModel;
            select.innerHTML = '<option value="">-- Custom --</option>';

            const categories = {};
            CMT.UBIQUITI_CAMERAS.forEach(cam => {
                if (!categories[cam.category]) categories[cam.category] = [];
                categories[cam.category].push(cam);
            });

            Object.entries(categories).forEach(([category, cameras]) => {
                const group = document.createElement('optgroup');
                group.label = category;
                cameras.forEach(cam => {
                    const option = document.createElement('option');
                    option.value = cam.sku;
                    option.textContent = `${cam.name} ($${cam.price})`;
                    group.appendChild(option);
                });
                select.appendChild(group);
            });
        }

        handleModelChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            if (!CMT.isCameraType(this.currentSelection.data.type)) return;

            const sku = this.elements.cameraModel.value;
            if (!sku) {
                // Switched to custom — keep current price, clear model and install cost
                this.pinManager.updatePin(this.currentSelection.data.id, { model: '', installCost: 0 });
                this.elements.installCostRow.style.display = 'none';
                return;
            }

            const cam = CMT.UBIQUITI_CAMERAS.find(c => c.sku === sku);
            if (!cam) return;

            this.pinManager.updatePin(this.currentSelection.data.id, {
                name: cam.name,
                price: cam.price,
                model: cam.sku,
                installCost: 1000
            });

            // Update the UI fields to reflect new values
            this.elements.pinName.value = cam.name;
            this.elements.cameraPrice.value = cam.price;
            this.elements.installCost.value = 1000;
            this.elements.installCostRow.style.display = 'block';
        }

        handleInstallCostChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            this.pinManager.updatePin(this.currentSelection.data.id, {
                installCost: parseFloat(this.elements.installCost.value) || 0
            });
        }

        updateLinkedDropOptions(cameraPin) {
            const drops = this.pinManager.getDrops();
            let options = '<option value="">-- Select Drop --</option>';

            drops.forEach(drop => {
                const selected = cameraPin.linkedDrop === drop.id ? 'selected' : '';
                options += `<option value="${drop.id}" ${selected}>${drop.name}</option>`;
            });

            this.elements.linkedDrop.innerHTML = options;
        }

        handleNameChange() {
            if (!this.currentSelection) return;

            if (this.currentSelection.type === 'pin') {
                this.pinManager.updatePin(this.currentSelection.data.id, {
                    name: this.elements.pinName.value
                });
            } else if (this.currentSelection.type === 'connection') {
                this.connectionManager.updateConnection(this.currentSelection.data.id, {
                    name: this.elements.pinName.value
                });
            } else if (this.currentSelection.type === 'building') {
                this.buildingManager.updateBuilding(this.currentSelection.data.id, {
                    name: this.elements.pinName.value
                });
            }
        }

        handlePriceChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            this.pinManager.updatePin(this.currentSelection.data.id, {
                price: parseFloat(this.elements.cameraPrice.value) || 0
            });
        }

        handleLinkedDropChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            this.pinManager.updatePin(this.currentSelection.data.id, {
                linkedDrop: this.elements.linkedDrop.value
            });
        }

        handleFovChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            if (!CMT.isCameraType(this.currentSelection.data.type)) return;

            this.pinManager.updatePin(this.currentSelection.data.id, {
                fovAngle: parseFloat(this.elements.fovAngle.value) || 0,
                fovSpread: parseFloat(this.elements.fovSpread.value) || 60,
                fovRange: parseFloat(this.elements.fovRange.value) || 100
            });
        }

        updatePhaseOptions(pin) {
            const phases = window.app ? window.app.phases : [];
            let options = '<option value="">-- Unassigned --</option>';
            phases.forEach(phase => {
                const selected = pin.phase === phase ? 'selected' : '';
                options += `<option value="${phase}" ${selected}>${phase}</option>`;
            });
            this.elements.pinPhase.innerHTML = options;
        }

        handlePhaseChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            const value = this.elements.pinPhase.value || null;
            this.pinManager.updatePin(this.currentSelection.data.id, { phase: value });
        }

        handleCustomColorChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            if (this.currentSelection.data.type !== 'custom') return;
            this.pinManager.updatePin(this.currentSelection.data.id, {
                color: this.elements.customColor.value
            });
        }

        handleCustomSizeChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            if (this.currentSelection.data.type !== 'custom') return;
            const w = Math.max(10, parseInt(this.elements.customWidth.value, 10) || 60);
            const h = Math.max(10, parseInt(this.elements.customHeight.value, 10) || 40);
            this.pinManager.updatePin(this.currentSelection.data.id, { width: w, height: h });
        }

        handleCustomRotationChange() {
            if (!this.currentSelection || this.currentSelection.type !== 'pin') return;
            if (this.currentSelection.data.type !== 'custom') return;
            let r = parseInt(this.elements.customRotation.value, 10) || 0;
            r = ((r % 360) + 360) % 360;
            this.pinManager.updatePin(this.currentSelection.data.id, { rotation: r });
        }

        handleDeleteClick() {
            if (!this.currentSelection) return;

            const name = this.currentSelection.data.name;
            const type = this.currentSelection.type;
            const typeLabel = type === 'connection' ? 'Connection' : type === 'building' ? 'Building' : 'Pin';

            this.showConfirmModal(
                `Delete ${typeLabel}`,
                `Are you sure you want to delete "${name}"?`,
                () => {
                    if (type === 'pin') {
                        this.pinManager.deletePin(this.currentSelection.data.id);
                    } else if (type === 'connection') {
                        this.connectionManager.deleteConnection(this.currentSelection.data.id);
                    } else if (type === 'building') {
                        this.buildingManager.deleteBuilding(this.currentSelection.data.id);
                    }
                    this.hideConfirmModal();
                }
            );
        }

        showConfirmModal(title, message, onConfirm) {
            this.elements.confirmTitle.textContent = title;
            this.elements.confirmMessage.textContent = message;
            this.elements.confirmModal.style.display = 'flex';
            this.elements.confirmYes.onclick = onConfirm;
        }

        hideConfirmModal() {
            this.elements.confirmModal.style.display = 'none';
        }

        showNewProjectConfirm(onConfirm) {
            this.showConfirmModal(
                'New Project',
                'Are you sure you want to start a new project? All unsaved changes will be lost.',
                () => {
                    onConfirm();
                    this.hideConfirmModal();
                }
            );
        }

    }

    window.CMT.UIManager = UIManager;
})();
