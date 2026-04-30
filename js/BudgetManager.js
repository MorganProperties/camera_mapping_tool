// Camera Mapping Tool - BudgetManager
// Computes cost summaries from pins and connections

(function() {
    'use strict';

    const CMT = window.CMT;

    class BudgetManager {
        constructor() {
            this.connectionCost = 400;
            this.taxRate = 0;
            this.pins = [];
            this.connections = [];

            this.elements = {
                cameraCount: document.getElementById('cameraCount'),
                existingCameraCount: document.getElementById('existingCameraCount'),
                switchCount: document.getElementById('switchCount'),
                nvrCount: document.getElementById('nvrCount'),
                accessControlCount: document.getElementById('accessControlCount'),
                existingAccessControlCount: document.getElementById('existingAccessControlCount'),
                antennaCount: document.getElementById('antennaCount'),
                budgetBreakdown: document.getElementById('budgetBreakdown'),
                equipmentSubtotal: document.getElementById('equipmentSubtotal'),
                antennaSubtotal: document.getElementById('antennaSubtotal'),
                subtotal: document.getElementById('subtotal'),
                taxRateDisplay: document.getElementById('taxRateDisplay'),
                taxAmount: document.getElementById('taxAmount'),
                totalCost: document.getElementById('totalCost'),
                defaultCameraPriceInput: document.getElementById('defaultCameraPrice'),
                defaultSwitchPriceInput: document.getElementById('defaultSwitchPrice'),
                defaultNvrPriceInput: document.getElementById('defaultNvrPrice'),
                defaultAccessControlPriceInput: document.getElementById('defaultAccessControlPrice'),
                connectionCostInput: document.getElementById('connectionCost'),
                salesTaxRateInput: document.getElementById('salesTaxRate')
            };

            this.init();
        }

        init() {
            this.elements.defaultCameraPriceInput.addEventListener('change', (e) => {
                CMT.DEFAULT_CAMERA_PRICE = parseFloat(e.target.value) || 1500;
            });

            this.elements.defaultSwitchPriceInput.addEventListener('change', (e) => {
                CMT.DEFAULT_SWITCH_PRICE = parseFloat(e.target.value) || 1600;
            });

            this.elements.defaultNvrPriceInput.addEventListener('change', (e) => {
                CMT.DEFAULT_NVR_PRICE = parseFloat(e.target.value) || 3000;
            });

            this.elements.defaultAccessControlPriceInput.addEventListener('change', (e) => {
                CMT.DEFAULT_ACCESS_CONTROL_PRICE = parseFloat(e.target.value) || 500;
            });

            this.elements.connectionCostInput.addEventListener('change', (e) => {
                this.connectionCost = parseFloat(e.target.value) || 0;
                this.update();
            });

            this.elements.salesTaxRateInput.addEventListener('change', (e) => {
                this.taxRate = parseFloat(e.target.value) || 0;
                this.update();
            });
        }

        setPins(pins) {
            this.pins = pins;
            this.update();
        }

        setConnections(connections) {
            this.connections = connections;
            this.update();
        }

        update() {
            const cameras = this.pins.filter(p => p.type === 'camera');
            const existingCameras = this.pins.filter(p => p.type === 'existing-camera');
            const switches = this.pins.filter(p => p.type === 'switch');
            const nvrs = this.pins.filter(p => p.type === 'nvr');
            const accessControls = this.pins.filter(p => p.type === 'access-control');
            const existingAccessControls = this.pins.filter(p => p.type === 'existing-access-control');
            const customs = this.pins.filter(p => p.type === 'custom');
            const antennaCount = this.getAntennaCount();

            let cameraTotal = 0;
            cameras.forEach(c => { cameraTotal += (c.price || 0) + (c.installCost || 0); });

            let switchTotal = 0;
            switches.forEach(s => { switchTotal += s.price || 0; });

            let nvrTotal = 0;
            nvrs.forEach(n => { nvrTotal += n.price || 0; });

            let accessControlTotal = 0;
            accessControls.forEach(a => { accessControlTotal += a.price || 0; });

            let customTotal = 0;
            customs.forEach(c => { customTotal += c.price || 0; });

            const equipmentTotal = cameraTotal + switchTotal + nvrTotal + accessControlTotal + customTotal;

            this.elements.cameraCount.textContent = cameras.length;
            this.elements.existingCameraCount.textContent = existingCameras.length;
            this.elements.switchCount.textContent = switches.length;
            this.elements.nvrCount.textContent = nvrs.length;
            this.elements.accessControlCount.textContent = accessControls.length;
            this.elements.existingAccessControlCount.textContent = existingAccessControls.length;
            this.elements.antennaCount.textContent = antennaCount;

            let breakdownHTML = '';
            if (cameras.length > 0) {
                breakdownHTML += `<div class="breakdown-item"><span>New Cameras x${cameras.length}</span><span>$${cameraTotal}</span></div>`;
            }
            if (switches.length > 0) {
                breakdownHTML += `<div class="breakdown-item"><span>Switches x${switches.length}</span><span>$${switchTotal}</span></div>`;
            }
            if (nvrs.length > 0) {
                breakdownHTML += `<div class="breakdown-item"><span>NVRs x${nvrs.length}</span><span>$${nvrTotal}</span></div>`;
            }
            if (accessControls.length > 0) {
                breakdownHTML += `<div class="breakdown-item"><span>Access Control x${accessControls.length}</span><span>$${accessControlTotal}</span></div>`;
            }
            if (customs.length > 0) {
                breakdownHTML += `<div class="breakdown-item"><span>Custom x${customs.length}</span><span>$${customTotal}</span></div>`;
            }
            this.elements.budgetBreakdown.innerHTML = breakdownHTML;

            const antennaTotal = antennaCount * this.connectionCost;
            const subtotal = equipmentTotal + antennaTotal;
            const taxAmount = Math.round(subtotal * (this.taxRate / 100) * 100) / 100;
            const total = subtotal + taxAmount;

            this.elements.equipmentSubtotal.textContent = `$${equipmentTotal}`;
            this.elements.antennaSubtotal.textContent = `$${antennaTotal}`;
            this.elements.subtotal.textContent = `$${subtotal}`;
            this.elements.taxRateDisplay.textContent = this.taxRate;
            this.elements.taxAmount.textContent = `$${taxAmount}`;
            this.elements.totalCost.textContent = `$${total}`;
        }

        // Count unique antenna endpoints from connections
        getAntennaCount() {
            const seen = new Set();
            this.connections.forEach(conn => {
                seen.add(`${conn.x1},${conn.y1}`);
                seen.add(`${conn.x2},${conn.y2}`);
            });
            return seen.size;
        }

        getState() {
            return {
                defaultCameraPrice: CMT.DEFAULT_CAMERA_PRICE,
                defaultSwitchPrice: CMT.DEFAULT_SWITCH_PRICE,
                defaultNvrPrice: CMT.DEFAULT_NVR_PRICE,
                defaultAccessControlPrice: CMT.DEFAULT_ACCESS_CONTROL_PRICE,
                connectionCost: this.connectionCost,
                taxRate: this.taxRate
            };
        }

        setState(state) {
            CMT.DEFAULT_CAMERA_PRICE = state.defaultCameraPrice || 1500;
            CMT.DEFAULT_SWITCH_PRICE = state.defaultSwitchPrice || 1600;
            CMT.DEFAULT_NVR_PRICE = state.defaultNvrPrice || 3000;
            CMT.DEFAULT_ACCESS_CONTROL_PRICE = state.defaultAccessControlPrice || 500;
            this.connectionCost = state.connectionCost || 400;
            this.taxRate = state.taxRate || 0;
            this.elements.defaultCameraPriceInput.value = CMT.DEFAULT_CAMERA_PRICE;
            this.elements.defaultSwitchPriceInput.value = CMT.DEFAULT_SWITCH_PRICE;
            this.elements.defaultNvrPriceInput.value = CMT.DEFAULT_NVR_PRICE;
            this.elements.defaultAccessControlPriceInput.value = CMT.DEFAULT_ACCESS_CONTROL_PRICE;
            this.elements.connectionCostInput.value = this.connectionCost;
            this.elements.salesTaxRateInput.value = this.taxRate;
        }

        reset() {
            this.pins = [];
            this.connections = [];
            CMT.DEFAULT_CAMERA_PRICE = 1500;
            CMT.DEFAULT_SWITCH_PRICE = 1600;
            CMT.DEFAULT_NVR_PRICE = 3000;
            CMT.DEFAULT_ACCESS_CONTROL_PRICE = 500;
            this.connectionCost = 400;
            this.taxRate = 0;
            this.elements.defaultCameraPriceInput.value = 1500;
            this.elements.defaultSwitchPriceInput.value = 1600;
            this.elements.defaultNvrPriceInput.value = 3000;
            this.elements.defaultAccessControlPriceInput.value = 500;
            this.elements.connectionCostInput.value = 400;
            this.elements.salesTaxRateInput.value = 0;
            this.update();
        }
    }

    window.CMT.BudgetManager = BudgetManager;
})();
