// Camera Mapping Tool - App (main orchestrator)
// Wires together all managers, handles project I/O, exports, and phases

(function() {
    'use strict';

    const CMT = window.CMT;

    class App {
        constructor() {
            this.mapManager = new CMT.MapManager(
                document.getElementById('mapContainer'),
                document.getElementById('mapCanvas'),
                document.getElementById('layoutImage')
            );

            this.connectionManager = new CMT.ConnectionManager(
                document.getElementById('connectionsLayer'),
                this.mapManager
            );

            this.pinManager = new CMT.PinManager(
                document.getElementById('pinsLayer'),
                this.mapManager
            );

            this.buildingManager = new CMT.BuildingManager(
                document.getElementById('buildingsLayer'),
                this.mapManager
            );

            this.budgetManager = new CMT.BudgetManager();
            this.uiManager = new CMT.UIManager(this.pinManager, this.connectionManager, this.buildingManager);

            this.currentMode = 'select';
            this.imageDataURL = null;
            this.projectName = '';
            this.phases = [];
            this.phaseFilters = {};
            this.pendingCustomData = null;

            this.init();
        }

        init() {
            this.setupToolbarButtons();
            this.setupCallbacks();
        }

        setupToolbarButtons() {
            const uploadBtn = document.getElementById('uploadBtn');
            const imageUpload = document.getElementById('imageUpload');

            uploadBtn.addEventListener('click', () => imageUpload.click());
            imageUpload.addEventListener('change', (e) => this.handleImageUpload(e));

            document.getElementById('addDropBtn').addEventListener('click', () => this.setMode('add-drop'));
            document.getElementById('addCameraBtn').addEventListener('click', () => this.setMode('add-camera'));
            document.getElementById('addConnectionBtn').addEventListener('click', () => this.setMode('add-connection'));
            document.getElementById('addSwitchBtn').addEventListener('click', () => this.setMode('add-switch'));
            document.getElementById('addExistingCameraBtn').addEventListener('click', () => this.setMode('add-existing-camera'));
            document.getElementById('addNvrBtn').addEventListener('click', () => this.setMode('add-nvr'));
            document.getElementById('addAccessControlBtn').addEventListener('click', () => this.setMode('add-access-control'));
            document.getElementById('addExistingAccessControlBtn').addEventListener('click', () => this.setMode('add-existing-access-control'));
            document.getElementById('addCustomBtn').addEventListener('click', () => this.openCustomPinModal());
            document.getElementById('addBuildingBtn').addEventListener('click', () => this.setMode('add-building'));
            document.getElementById('addBuildingRectBtn').addEventListener('click', () => this.setMode('add-building-rect'));
            document.getElementById('selectModeBtn').addEventListener('click', () => this.setMode('select'));
            document.getElementById('panModeBtn').addEventListener('click', () => this.setMode('pan'));

            document.getElementById('newProjectBtn').addEventListener('click', () => this.newProject());
            document.getElementById('saveProjectBtn').addEventListener('click', () => this.saveProject());
            document.getElementById('loadProjectBtn').addEventListener('click', () => document.getElementById('loadProjectInput').click());
            document.getElementById('loadProjectInput').addEventListener('change', (e) => this.loadProject(e));
            document.getElementById('exportExcelBtn').addEventListener('click', () => this.exportExcel());
            document.getElementById('exportPdfBtn').addEventListener('click', () => this.exportPDF());

            this.setupFilterButtons();

            document.getElementById('addPhaseBtn').addEventListener('click', () => this.addPhase());
        }

        setupFilterButtons() {
            const pinsLayer = document.getElementById('pinsLayer');
            const connectionsLayer = document.getElementById('connectionsLayer');
            const buildingsLayer = document.getElementById('buildingsLayer');

            this.filters = {
                drops: true, cameras: true, existingCameras: true,
                switches: true, nvrs: true, accessControl: true,
                existingAccessControl: true, custom: true, connections: true,
                fov: true, buildings: true
            };

            const toggle = (filterKey, btnId, layer, cssClass) => {
                document.getElementById(btnId).addEventListener('click', () => {
                    this.filters[filterKey] = !this.filters[filterKey];
                    document.getElementById(btnId).classList.toggle('active', this.filters[filterKey]);
                    layer.classList.toggle(cssClass, !this.filters[filterKey]);
                });
            };

            toggle('drops', 'filterDropsBtn', pinsLayer, 'hide-drops');
            toggle('cameras', 'filterCamerasBtn', pinsLayer, 'hide-cameras');
            toggle('existingCameras', 'filterExistingCamerasBtn', pinsLayer, 'hide-existing-cameras');
            toggle('switches', 'filterSwitchesBtn', pinsLayer, 'hide-switches');
            toggle('nvrs', 'filterNvrsBtn', pinsLayer, 'hide-nvrs');
            toggle('accessControl', 'filterAccessControlBtn', pinsLayer, 'hide-access-control');
            toggle('existingAccessControl', 'filterExistingAccessControlBtn', pinsLayer, 'hide-existing-access-control');
            toggle('custom', 'filterCustomBtn', pinsLayer, 'hide-custom');
            toggle('connections', 'filterConnectionsBtn', connectionsLayer, 'hidden');
            toggle('fov', 'filterFovBtn', pinsLayer, 'hide-fov');
            toggle('buildings', 'filterBuildingsBtn', buildingsLayer, 'hidden');
        }

        setupCallbacks() {
            this.mapManager.onPinPlacement = (type, x, y) => {
                if (type === 'custom') {
                    const data = this.pendingCustomData || {};
                    this.pinManager.createPin(type, x, y, data);
                    this.pendingCustomData = null;
                    this.setMode('select');
                } else {
                    this.pinManager.createPin(type, x, y);
                }
            };

            this.mapManager.onConnectionPointPlacement = (x, y) => {
                if (this.connectionManager.hasPendingPoint()) {
                    this.connectionManager.completeConnection(x, y);
                } else {
                    this.connectionManager.startConnection(x, y);
                }
            };

            this.mapManager.onBuildingPointPlacement = (x, y) => {
                this.buildingManager.addPoint(x, y);
            };

            this.mapManager.onMouseMove = (x, y) => {
                this.connectionManager.updatePreview(x, y);
            };

            this.mapManager.onBuildingMouseMove = (x, y) => {
                this.buildingManager.updatePreviewLine(x, y);
            };

            this.mapManager.onRectBuildingDown = (x, y) => {
                this.buildingManager.startRect(x, y);
            };
            this.mapManager.onRectBuildingMove = (x, y) => {
                this.buildingManager.updateRect(x, y);
            };
            this.mapManager.onRectBuildingUp = (x, y) => {
                this.buildingManager.completeRect(x, y);
            };

            this.mapManager.onEmptyClick = () => {
                this.pinManager.deselectAll();
                this.connectionManager.deselectAll();
                this.buildingManager.deselectAll();
            };

            this.pinManager.onPinSelect = (pin) => {
                this.connectionManager.deselectAll(true);
                this.buildingManager.deselectAll(true);
                this.uiManager.showPinProperties(pin);
            };

            this.connectionManager.onConnectionSelect = (connection) => {
                this.pinManager.deselectAll(true);
                this.buildingManager.deselectAll(true);
                this.uiManager.showConnectionProperties(connection);
            };

            this.buildingManager.onBuildingSelect = (building) => {
                this.pinManager.deselectAll(true);
                this.connectionManager.deselectAll(true);
                this.uiManager.showBuildingProperties(building);
            };

            this.pinManager.onPinsChange = (pins) => {
                this.uiManager.updatePinList(pins, this.connectionManager.connections);
                this.budgetManager.setPins(pins);
                this.updatePinBuildingAssociations();
                this.applyPhaseFilters();
            };

            this.connectionManager.onConnectionsChange = (connections) => {
                this.uiManager.updatePinList(this.pinManager.pins, connections);
                this.budgetManager.setConnections(connections);
            };

            this.buildingManager.onBuildingsChange = (buildings) => {
                this.uiManager.updatePinList(this.pinManager.pins, this.connectionManager.connections);
                this.updatePinBuildingAssociations();
            };
        }

        setMode(mode) {
            if (this.currentMode === 'add-connection' && mode !== 'add-connection') {
                this.connectionManager.cancelPending();
            }
            if (this.currentMode === 'add-building' && mode !== 'add-building') {
                this.buildingManager.cancelPending();
            }
            if (this.currentMode === 'add-building-rect' && mode !== 'add-building-rect') {
                this.buildingManager.cancelRect();
            }
            if (this.currentMode === 'add-custom' && mode !== 'add-custom') {
                this.pendingCustomData = null;
            }

            this.currentMode = mode;
            this.mapManager.setMode(mode);

            const buttons = {
                'select': 'selectModeBtn', 'pan': 'panModeBtn',
                'add-drop': 'addDropBtn', 'add-camera': 'addCameraBtn',
                'add-connection': 'addConnectionBtn', 'add-switch': 'addSwitchBtn',
                'add-existing-camera': 'addExistingCameraBtn', 'add-nvr': 'addNvrBtn',
                'add-access-control': 'addAccessControlBtn',
                'add-existing-access-control': 'addExistingAccessControlBtn',
                'add-custom': 'addCustomBtn',
                'add-building': 'addBuildingBtn', 'add-building-rect': 'addBuildingRectBtn'
            };

            Object.entries(buttons).forEach(([btnMode, btnId]) => {
                document.getElementById(btnId).classList.toggle('active', btnMode === mode);
            });

            if (mode !== 'select') {
                this.pinManager.deselectAll();
                this.connectionManager.deselectAll();
            }
        }

        async handleImageUpload(e) {
            const file = e.target.files[0];
            if (!file) return;

            try {
                this.imageDataURL = await this.mapManager.loadImage(file);
                this.setMode('select');
            } catch (error) {
                console.error('Failed to load image:', error);
                alert('Failed to load image. Please try another file.');
            }

            e.target.value = '';
        }

        newProject() {
            this.uiManager.showNewProjectConfirm(() => {
                this.mapManager.reset();
                this.pinManager.reset();
                this.connectionManager.reset();
                this.buildingManager.reset();
                this.budgetManager.reset();
                this.imageDataURL = null;
                this.projectName = '';
                this.phases = [];
                this.phaseFilters = {};
                this.renderPhaseFilters();
                this.setMode('select');
            });
        }

        openCustomPinModal() {
            const modal = document.getElementById('customPinModal');
            const nameInput = document.getElementById('customPinNameInput');
            const costInput = document.getElementById('customPinCostInput');
            const colorInput = document.getElementById('customPinColorInput');
            const confirmBtn = document.getElementById('customPinConfirm');
            const cancelBtn = document.getElementById('customPinCancel');

            nameInput.value = '';
            costInput.value = 0;
            colorInput.value = '#38bdf8';
            modal.style.display = 'flex';
            nameInput.focus();

            const cleanup = () => {
                modal.style.display = 'none';
                confirmBtn.removeEventListener('click', onConfirm);
                cancelBtn.removeEventListener('click', onCancel);
                nameInput.removeEventListener('keydown', onKeydown);
            };

            const onConfirm = () => {
                const name = nameInput.value.trim();
                if (!name) { nameInput.focus(); return; }
                this.pendingCustomData = {
                    name,
                    price: parseFloat(costInput.value) || 0,
                    color: colorInput.value
                };
                cleanup();
                this.setMode('add-custom');
            };

            const onCancel = () => cleanup();

            const onKeydown = (e) => {
                if (e.key === 'Enter') onConfirm();
                if (e.key === 'Escape') onCancel();
            };

            confirmBtn.addEventListener('click', onConfirm);
            cancelBtn.addEventListener('click', onCancel);
            nameInput.addEventListener('keydown', onKeydown);
            costInput.addEventListener('keydown', onKeydown);
        }

        saveProject() {
            const modal = document.getElementById('saveModal');
            const input = document.getElementById('saveProjectName');
            const confirmBtn = document.getElementById('saveConfirm');
            const cancelBtn = document.getElementById('saveCancel');

            input.value = this.projectName || '';
            modal.style.display = 'flex';
            input.focus();
            input.select();

            const cleanup = () => {
                modal.style.display = 'none';
                confirmBtn.removeEventListener('click', onSave);
                cancelBtn.removeEventListener('click', onCancel);
                input.removeEventListener('keydown', onKeydown);
            };

            const onSave = () => {
                const name = input.value.trim() || 'Untitled Project';
                this.projectName = name;
                cleanup();
                this.doSaveProject(name);
            };

            const onCancel = () => cleanup();

            const onKeydown = (e) => {
                if (e.key === 'Enter') onSave();
                if (e.key === 'Escape') onCancel();
            };

            confirmBtn.addEventListener('click', onSave);
            cancelBtn.addEventListener('click', onCancel);
            input.addEventListener('keydown', onKeydown);
        }

        doSaveProject(name) {
            const project = {
                version: 1,
                name: name,
                image: this.imageDataURL,
                pins: this.pinManager.getState(),
                connections: this.connectionManager.getState(),
                buildings: this.buildingManager.getState(),
                budget: this.budgetManager.getState(),
                map: this.mapManager.getState(),
                phases: this.phases
            };

            const json = JSON.stringify(project, null, 2);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const filename = name.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '-');
            const a = document.createElement('a');
            a.href = url;
            a.download = `${filename}.json`;
            a.click();

            URL.revokeObjectURL(url);
        }

        exportExcel() {
            const typeLabels = {
                'camera': 'New Camera', 'existing-camera': 'Existing Camera',
                'switch': 'Network Switch', 'nvr': 'NVR', 'drop': 'Network Drop',
                'access-control': 'Access Control', 'existing-access-control': 'Existing Access Control',
                'custom': 'Custom Item'
            };

            const rows = this.pinManager.pins.map(pin => {
                const building = this.buildingManager.getBuildingAtPoint(pin.x, pin.y);
                const typeLabel = pin.type === 'custom' ? (pin.name || 'Custom Item') : (typeLabels[pin.type] || pin.type);
                return {
                    building: building ? building.name : '',
                    type: typeLabel,
                    name: pin.name, cost: (pin.price || 0) + (pin.installCost || 0), phase: pin.phase || ''
                };
            });

            const antennaCost = this.budgetManager.connectionCost;
            this.connectionManager.getUniqueAntennas().forEach(ant => {
                rows.push({ building: '', type: 'PtP Antenna', name: ant.name, cost: antennaCost });
            });

            rows.sort((a, b) => {
                const bldgA = a.building || '\uffff';
                const bldgB = b.building || '\uffff';
                return bldgA.localeCompare(bldgB) || a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
            });

            const summary = {};
            let grandTotal = 0;
            rows.forEach(r => {
                const key = `${r.building}|||${r.type}`;
                if (!summary[key]) summary[key] = { building: r.building, type: r.type, qty: 0, total: 0 };
                summary[key].qty++;
                summary[key].total += r.cost;
                grandTotal += r.cost;
            });

            const esc = (v) => {
                const s = String(v);
                return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
            };

            const lines = [];
            lines.push(['Building', 'Type', 'Name', 'Unit Cost', 'Phase'].map(esc).join(','));
            rows.forEach(r => lines.push([r.building, r.type, r.name, r.cost, r.phase].map(esc).join(',')));
            lines.push('', '');
            lines.push(['Building', 'Type', 'Quantity', 'Total Cost'].map(esc).join(','));
            Object.values(summary).sort((a, b) => {
                const bA = a.building || '\uffff'; const bB = b.building || '\uffff';
                return bA.localeCompare(bB) || a.type.localeCompare(b.type);
            }).forEach(s => lines.push([s.building, s.type, s.qty, s.total].map(esc).join(',')));

            const taxRate = this.budgetManager.taxRate;
            const taxAmount = Math.round(grandTotal * (taxRate / 100) * 100) / 100;
            lines.push('');
            lines.push(['', '', 'Subtotal', grandTotal].map(esc).join(','));
            lines.push(['', '', `Sales Tax (${taxRate}%)`, taxAmount].map(esc).join(','));
            lines.push(['', '', 'Grand Total', grandTotal + taxAmount].map(esc).join(','));

            const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `camera-project-export-${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        }

        async exportPDF() {
            const btn = document.getElementById('exportPdfBtn');
            const origText = btn.textContent;
            btn.textContent = 'Generating...';
            btn.disabled = true;

            try {
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF('portrait', 'mm', 'a4');
                const pageW = doc.internal.pageSize.getWidth();
                const pageH = doc.internal.pageSize.getHeight();
                const margin = 15;
                const contentW = pageW - margin * 2;

                const TC = {
                    pageBg: [10,22,40], headerBg: [15,40,71], accent: [30,73,118],
                    lightBlue: [56,189,248], paleBlue: [125,211,252], white: [255,255,255],
                    muted: [148,163,184], rowAlt: [12,28,50], totalBg: [22,60,102],
                };

                const drawPageBg = () => { doc.setFillColor(...TC.pageBg); doc.rect(0,0,pageW,pageH,'F'); };
                drawPageBg();
                const addThemedPage = () => { doc.addPage(); drawPageBg(); };
                const fmt = (n) => '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

                const typeLabels = {
                    'camera': 'New Camera', 'existing-camera': 'Existing Camera',
                    'switch': 'Network Switch', 'nvr': 'NVR', 'drop': 'Network Drop',
                    'access-control': 'Access Control', 'existing-access-control': 'Existing Access Control',
                    'custom': 'Custom Item'
                };

                const drawPageTitle = (title, yPos) => {
                    doc.setFont('helvetica','bold'); doc.setFontSize(20);
                    doc.setTextColor(...TC.lightBlue); doc.text(title, margin, yPos);
                    doc.setDrawColor(...TC.accent); doc.setLineWidth(0.5);
                    doc.line(margin, yPos+2, margin+contentW, yPos+2);
                    return yPos + 12;
                };

                const drawSectionBar = (text, yPos) => {
                    doc.setFillColor(...TC.headerBg); doc.rect(margin, yPos-5.5, contentW, 8, 'F');
                    doc.setFont('helvetica','bold'); doc.setFontSize(11);
                    doc.setTextColor(...TC.lightBlue); doc.text(text, margin+4, yPos);
                    return yPos + 8;
                };

                const drawTable = (cols, rows, startY) => {
                    const rowH = 7, pad = 3;
                    let y = startY;
                    const totalW = cols.reduce((s,c) => s+c.width, 0);
                    const tableX = margin + (contentW-totalW)/2;
                    const colX = []; let cx = tableX;
                    cols.forEach(col => { colX.push(cx); cx += col.width; });

                    doc.setFillColor(...TC.headerBg); doc.rect(tableX, y, totalW, rowH, 'F');
                    doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(...TC.paleBlue);
                    cols.forEach((col,i) => {
                        const ty = y + rowH*0.68;
                        if (col.align==='right') doc.text(col.label, colX[i]+col.width-pad, ty, {align:'right'});
                        else if (col.align==='center') doc.text(col.label, colX[i]+col.width/2, ty, {align:'center'});
                        else doc.text(col.label, colX[i]+pad, ty);
                    });
                    y += rowH;
                    doc.setDrawColor(...TC.accent); doc.setLineWidth(0.3); doc.line(tableX, y, tableX+totalW, y);

                    doc.setFont('helvetica','normal'); doc.setFontSize(9);
                    rows.forEach((row, idx) => {
                        doc.setFillColor(...(idx%2===0 ? TC.pageBg : TC.rowAlt));
                        doc.rect(tableX, y, totalW, rowH, 'F'); doc.setTextColor(...TC.white);
                        cols.forEach((col,ci) => {
                            const val = String(row[ci] != null ? row[ci] : '');
                            const ty = y + rowH*0.68;
                            if (col.align==='right') doc.text(val, colX[ci]+col.width-pad, ty, {align:'right'});
                            else if (col.align==='center') doc.text(val, colX[ci]+col.width/2, ty, {align:'center'});
                            else doc.text(val, colX[ci]+pad, ty);
                        });
                        y += rowH;
                    });
                    return { y, tableX, totalW, colX, cols, rowH, pad };
                };

                const drawTotalRow = (tbl, label, value, options={}) => {
                    const { tableX, totalW, colX, cols, rowH, pad } = tbl;
                    const isGrand = options.grand||false, isBold = options.bold||isGrand;
                    const rH = isGrand ? 9 : rowH;
                    let y = tbl.y;
                    if (options.topLine) { doc.setDrawColor(...TC.accent); doc.setLineWidth(0.3); doc.line(tableX,y,tableX+totalW,y); }
                    doc.setFillColor(...(isGrand ? TC.totalBg : TC.headerBg)); doc.rect(tableX, y, totalW, rH, 'F');
                    doc.setFont('helvetica', isBold?'bold':'normal'); doc.setFontSize(isGrand?11:9);
                    doc.setTextColor(...(isGrand ? TC.lightBlue : TC.white));
                    const ty = y + rH*0.68;
                    doc.text(label, colX[0]+pad, ty);
                    const lastCol = cols[cols.length-1], lastX = colX[cols.length-1];
                    doc.text(value, lastX+lastCol.width-pad, ty, {align:'right'});
                    if (isGrand) { doc.setDrawColor(...TC.lightBlue); doc.setLineWidth(0.4); doc.line(tableX, y+rH, tableX+totalW, y+rH); }
                    tbl.y = y + rH;
                    return tbl;
                };

                // --- Gather data ---
                const pins = this.pinManager.pins;
                const buildings = this.buildingManager.buildings;
                const antennas = this.connectionManager.getUniqueAntennas();
                const cameras = pins.filter(p => p.type==='camera');
                const existingCameras = pins.filter(p => p.type==='existing-camera');
                const switches = pins.filter(p => p.type==='switch');
                const nvrs = pins.filter(p => p.type==='nvr');
                const drops = pins.filter(p => p.type==='drop');
                const antennaCost = this.budgetManager.connectionCost;
                const taxRate = this.budgetManager.taxRate;

                let cameraTotal=0; cameras.forEach(c => { cameraTotal += (c.price||0) + (c.installCost||0); });
                let switchTotal=0; switches.forEach(s => { switchTotal += s.price||0; });
                let nvrTotal=0; nvrs.forEach(n => { nvrTotal += n.price||0; });
                const equipmentTotal = cameraTotal + switchTotal + nvrTotal;
                const antennaTotal = antennas.length * antennaCost;
                const subtotal = equipmentTotal + antennaTotal;
                const taxAmount = Math.round(subtotal * (taxRate/100) * 100) / 100;
                const grandTotal = subtotal + taxAmount;

                // PAGE 1: Executive Summary
                let y = margin + 5;
                doc.setFont('helvetica','bold'); doc.setFontSize(26); doc.setTextColor(...TC.lightBlue);
                doc.text('Project Report', margin, y+8);
                doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(...TC.muted);
                doc.text(new Date().toLocaleDateString(), margin, y+16);
                doc.setDrawColor(...TC.accent); doc.setLineWidth(0.5);
                doc.line(margin, y+19, margin+contentW, y+19);
                y += 30;

                y = drawSectionBar('Executive Summary', y);
                doc.setFontSize(10); doc.setFont('helvetica','normal'); doc.setTextColor(...TC.white);
                const summaryText =
                    `This project encompasses ${buildings.length} building(s), ` +
                    `${cameras.length} new camera(s), ${existingCameras.length} existing camera(s), ` +
                    `${antennas.length} PtP antenna(s), ${nvrs.length} NVR(s), ` +
                    `${switches.length} network switch(es), and ${drops.length} network drop(s). ` +
                    `The project spans ${this.phases.length} phase(s). ` +
                    `Total estimated cost: ${fmt(grandTotal)} (including ${taxRate}% sales tax).`;
                const summaryLines = doc.splitTextToSize(summaryText, contentW-8);
                doc.text(summaryLines, margin+4, y+2);
                y += summaryLines.length * 5 + 8;

                y = drawSectionBar('Project Overview', y);
                let tbl = drawTable(
                    [{label:'Metric',width:80,align:'left'},{label:'Count',width:40,align:'right'}],
                    [['Buildings',buildings.length],['New Cameras',cameras.length],['Existing Cameras',existingCameras.length],
                     ['Network Switches',switches.length],['NVRs',nvrs.length],['Network Drops',drops.length],
                     ['PtP Antennas',antennas.length],['Phases',this.phases.length]], y
                );
                tbl = drawTotalRow(tbl, 'Estimated Total', fmt(grandTotal), {grand:true, topLine:true});

                // PAGE 2: Site Image
                addThemedPage();
                y = drawPageTitle('Site Layout', margin+10);
                if (this.mapManager.imageLoaded) {
                    const savedScale=this.mapManager.scale, savedTX=this.mapManager.translateX, savedTY=this.mapManager.translateY;
                    this.mapManager.scale=1; this.mapManager.translateX=0; this.mapManager.translateY=0;
                    this.mapManager.applyTransform();
                    await new Promise(r => setTimeout(r, 200));
                    const canvas = await html2canvas(document.getElementById('mapCanvas'), {
                        backgroundColor:null, scale:2, useCORS:true, logging:false,
                        width:this.mapManager.imageWidth, height:this.mapManager.imageHeight, x:0, y:0
                    });
                    this.mapManager.scale=savedScale; this.mapManager.translateX=savedTX; this.mapManager.translateY=savedTY;
                    this.mapManager.applyTransform();
                    const imgData = canvas.toDataURL('image/png');
                    const ratio = canvas.height/canvas.width;
                    let imgW=contentW, imgH=imgW*ratio;
                    const maxH = pageH-margin*2-20;
                    if (imgH>maxH) { imgH=maxH; imgW=imgH/ratio; }
                    doc.addImage(imgData, 'PNG', margin+(contentW-imgW)/2, y, imgW, imgH);
                } else {
                    doc.setFontSize(11); doc.setFont('helvetica','italic'); doc.setTextColor(...TC.muted);
                    doc.text('No site image loaded.', margin, y+10);
                }

                // PAGE 3: Budget Summary
                addThemedPage();
                y = drawPageTitle('Budget Summary', margin+10);
                const budgetCols = [{label:'Item Type',width:65,align:'left'},{label:'Quantity',width:30,align:'center'},{label:'Unit Cost',width:40,align:'right'},{label:'Subtotal',width:45,align:'right'}];
                const budgetRows = [];
                if (cameras.length>0) { const avg=Math.round(cameraTotal/cameras.length); budgetRows.push(['New Cameras',cameras.length,fmt(avg),fmt(cameraTotal)]); }
                if (existingCameras.length>0) budgetRows.push(['Existing Cameras',existingCameras.length,fmt(0),fmt(0)]);
                if (switches.length>0) { const avg=Math.round(switchTotal/switches.length); budgetRows.push(['Network Switches',switches.length,fmt(avg),fmt(switchTotal)]); }
                if (nvrs.length>0) { const avg=Math.round(nvrTotal/nvrs.length); budgetRows.push(['NVRs',nvrs.length,fmt(avg),fmt(nvrTotal)]); }
                if (drops.length>0) budgetRows.push(['Network Drops',drops.length,fmt(0),fmt(0)]);
                if (antennas.length>0) budgetRows.push(['PtP Antennas',antennas.length,fmt(antennaCost),fmt(antennaTotal)]);
                tbl = drawTable(budgetCols, budgetRows, y);
                tbl = drawTotalRow(tbl, 'Subtotal', fmt(subtotal), {bold:true, topLine:true});
                tbl = drawTotalRow(tbl, `Sales Tax (${taxRate}%)`, fmt(taxAmount), {});
                tbl = drawTotalRow(tbl, 'Grand Total', fmt(grandTotal), {grand:true, topLine:true});

                // PAGE 4+: Breakdown
                addThemedPage();
                y = drawPageTitle('Breakdown by Building', margin+10);
                const buildingGroups = {};
                pins.forEach(pin => {
                    const bldg = this.buildingManager.getBuildingAtPoint(pin.x, pin.y);
                    const name = bldg ? bldg.name : 'Unassigned';
                    if (!buildingGroups[name]) buildingGroups[name] = [];
                    buildingGroups[name].push(pin);
                });
                const breakdownCols = [{label:'Type',width:65,align:'left'},{label:'Qty',width:25,align:'center'},{label:'Cost',width:45,align:'right'}];
                Object.entries(buildingGroups).forEach(([bldgName, bldgPins]) => {
                    if (y>pageH-55) { addThemedPage(); y=margin+10; }
                    y = drawSectionBar(bldgName, y+2);
                    const counts = {}; let bldgTotal=0;
                    bldgPins.forEach(p => { const t = p.type === 'custom' ? (p.name || 'Custom Item') : (typeLabels[p.type]||p.type); if(!counts[t])counts[t]={qty:0,cost:0}; const pc=(p.price||0)+(p.installCost||0); counts[t].qty++; counts[t].cost+=pc; bldgTotal+=pc; });
                    tbl = drawTable(breakdownCols, Object.entries(counts).map(([type,d])=>[type,d.qty,fmt(d.cost)]), y);
                    tbl = drawTotalRow(tbl, 'Building Total', fmt(bldgTotal), {bold:true, topLine:true});
                    y = tbl.y + 6;
                });

                if (y>pageH-55) { addThemedPage(); y=margin+10; }
                y += 4;
                y = drawPageTitle('Breakdown by Phase', y);
                const phaseGroups = {};
                pins.forEach(pin => { const phase=pin.phase||'Unassigned'; if(!phaseGroups[phase])phaseGroups[phase]=[]; phaseGroups[phase].push(pin); });
                Object.entries(phaseGroups).forEach(([phaseName, phasePins]) => {
                    if (y>pageH-55) { addThemedPage(); y=margin+10; }
                    y = drawSectionBar(phaseName, y+2);
                    const counts = {}; let phaseTotal=0;
                    phasePins.forEach(p => { const t = p.type === 'custom' ? (p.name || 'Custom Item') : (typeLabels[p.type]||p.type); if(!counts[t])counts[t]={qty:0,cost:0}; const pc=(p.price||0)+(p.installCost||0); counts[t].qty++; counts[t].cost+=pc; phaseTotal+=pc; });
                    tbl = drawTable(breakdownCols, Object.entries(counts).map(([type,d])=>[type,d.qty,fmt(d.cost)]), y);
                    tbl = drawTotalRow(tbl, 'Phase Total', fmt(phaseTotal), {bold:true, topLine:true});
                    y = tbl.y + 6;
                });

                doc.save(`project-report-${Date.now()}.pdf`);
            } catch (err) {
                console.error('PDF generation failed:', err);
                alert('Failed to generate PDF. See console for details.');
            } finally {
                btn.textContent = origText;
                btn.disabled = false;
            }
        }

        addPhase() {
            const name = prompt('Enter phase name:');
            if (!name || !name.trim()) return;
            const trimmed = name.trim();
            if (this.phases.includes(trimmed)) { alert('Phase already exists.'); return; }
            this.phases.push(trimmed);
            this.phaseFilters[trimmed] = true;
            this.renderPhaseFilters();
        }

        removePhase(phase) {
            this.phases = this.phases.filter(p => p !== phase);
            delete this.phaseFilters[phase];
            this.pinManager.pins.forEach(pin => {
                if (pin.phase === phase) this.pinManager.updatePin(pin.id, { phase: null });
            });
            this.renderPhaseFilters();
            this.applyPhaseFilters();
        }

        renderPhaseFilters() {
            const container = document.getElementById('phaseFilters');
            container.innerHTML = '';

            const unassignedBtn = document.createElement('button');
            unassignedBtn.className = 'toolbar-btn filter-btn' + (this.phaseFilters['__unassigned__'] !== false ? ' active' : '');
            unassignedBtn.textContent = 'Unassigned';
            unassignedBtn.addEventListener('click', () => {
                const isActive = this.phaseFilters['__unassigned__'] !== false;
                this.phaseFilters['__unassigned__'] = !isActive;
                unassignedBtn.classList.toggle('active', !isActive);
                this.applyPhaseFilters();
            });
            container.appendChild(unassignedBtn);

            this.phases.forEach(phase => {
                const btn = document.createElement('button');
                btn.className = 'toolbar-btn filter-btn' + (this.phaseFilters[phase] !== false ? ' active' : '');
                btn.textContent = phase;
                btn.addEventListener('click', () => {
                    const isActive = this.phaseFilters[phase] !== false;
                    this.phaseFilters[phase] = !isActive;
                    btn.classList.toggle('active', !isActive);
                    this.applyPhaseFilters();
                });
                btn.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    if (confirm(`Remove phase "${phase}"? Pins assigned to it will become Unassigned.`)) {
                        this.removePhase(phase);
                    }
                });
                container.appendChild(btn);
            });
        }

        applyPhaseFilters() {
            const pinsLayer = document.getElementById('pinsLayer');
            const anyPhaseFilterOff = this.phaseFilters['__unassigned__'] === false ||
                this.phases.some(p => this.phaseFilters[p] === false);

            if (!anyPhaseFilterOff) {
                pinsLayer.querySelectorAll('.pin[data-phase-hidden]').forEach(el => el.removeAttribute('data-phase-hidden'));
                return;
            }

            this.pinManager.pins.forEach(pin => {
                const el = this.pinManager.getPinElement(pin.id);
                if (!el) return;
                const phase = pin.phase;
                const visible = !phase ? this.phaseFilters['__unassigned__'] !== false : this.phaseFilters[phase] !== false;
                if (visible) el.removeAttribute('data-phase-hidden');
                else el.setAttribute('data-phase-hidden', '');
            });
        }

        updatePinBuildingAssociations() {
            this.pinManager.pins.forEach(pin => {
                const el = this.pinManager.getPinElement(pin.id);
                if (!el) return;
                const building = this.buildingManager.getBuildingAtPoint(pin.x, pin.y);
                if (building) el.setAttribute('data-building', building.id);
                else el.removeAttribute('data-building');
            });
        }

        async loadProject(e) {
            const file = e.target.files[0];
            if (!file) return;

            try {
                const text = await file.text();
                const project = JSON.parse(text);

                this.projectName = project.name || '';

                if (project.image) {
                    await this.mapManager.loadImageFromDataURL(project.image);
                    this.imageDataURL = project.image;
                }
                if (project.pins) this.pinManager.setState(project.pins);
                if (project.connections) this.connectionManager.setState(project.connections);
                if (project.buildings) this.buildingManager.setState(project.buildings);
                if (project.budget) this.budgetManager.setState(project.budget);
                if (project.map) this.mapManager.setState(project.map);
                if (project.phases) {
                    this.phases = project.phases;
                    this.phaseFilters = {};
                    this.phases.forEach(p => { this.phaseFilters[p] = true; });
                    this.renderPhaseFilters();
                }

                this.setMode('select');
            } catch (error) {
                console.error('Failed to load project:', error);
                alert('Failed to load project. The file may be corrupted or invalid.');
            }

            e.target.value = '';
        }
    }

    // Initialize app when DOM is ready
    document.addEventListener('DOMContentLoaded', () => {
        window.app = new App();
    });
})();
