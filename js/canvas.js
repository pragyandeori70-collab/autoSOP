/**
 * Interactive SVG Workflow Canvas Visualizer
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-08 (Workflow Visualization) & NFR-01.3
 */

export class WorkflowCanvas {
  constructor(containerElement, options = {}) {
    this.container = containerElement;
    this.onNodeSelect = options.onNodeSelect || (() => {});
    this.onNodeMove = options.onNodeMove || (() => {});
    this.onEdgeSelect = options.onEdgeSelect || (() => {});

    this.scale = 1.0;
    this.panX = 40;
    this.panY = 20;
    this.isPanning = false;
    this.panStartX = 0;
    this.panStartY = 0;

    this.selectedNodeId = null;
    this.highlightedNodeIds = new Set();
    this.highlightedEdgeIds = new Set();
    this.activePathNodeIds = [];

    this.draggingNode = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;

    this.workflow = null;
    this.gridMode = 'dots'; // 'dots', 'clean'
    this.setupDOM();
    this.bindEvents();
  }

  setupDOM() {
    this.container.innerHTML = `
      <div class="canvas-viewport grid-dots" style="width: 100%; height: 100%; overflow: hidden; position: relative;">
        <!-- Canvas Top Meta Bar -->
        <div class="canvas-top-bar" style="position: absolute; top: 12px; left: 16px; z-index: 10; display: flex; gap: 8px; align-items: center; pointer-events: none;">
          <div class="canvas-meta-pill" style="pointer-events: auto; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 20px; padding: 4px 12px; font-size: 11px; font-weight: 600; display: flex; gap: 10px; align-items: center; box-shadow: var(--shadow-sm);">
            <span style="color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">CANVAS:</span>
            <span id="canvas-node-count" style="color: var(--brand-primary); font-weight: 700;">0 Nodes</span>
            <span style="color: var(--border-color);">|</span>
            <span id="canvas-decision-count" style="color: var(--warning-text); font-weight: 700;">0 Decisions</span>
            <span style="color: var(--border-color);">|</span>
            <span id="canvas-zoom-indicator" style="color: var(--text-secondary);">100%</span>
          </div>
        </div>

        <svg class="workflow-svg" width="100%" height="100%" style="display: block; cursor: grab;">
          <defs>
            <!-- Drop Shadow Filters -->
            <filter id="node-shadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000000" flood-opacity="0.08"/>
            </filter>
            <filter id="node-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#3b82f6" flood-opacity="0.6"/>
            </filter>
            <filter id="error-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#ef4444" flood-opacity="0.6"/>
            </filter>
            <filter id="warning-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#f59e0b" flood-opacity="0.6"/>
            </filter>
            <filter id="active-path-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="8" flood-color="#10b981" flood-opacity="0.8"/>
            </filter>

            <!-- Gradients -->
            <linearGradient id="grad-start" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#10b981"/>
              <stop offset="100%" stop-color="#059669"/>
            </linearGradient>
            <linearGradient id="grad-end" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f43f5e"/>
              <stop offset="100%" stop-color="#be123c"/>
            </linearGradient>
            <linearGradient id="grad-decision" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fffbeb"/>
              <stop offset="100%" stop-color="#fef3c7"/>
            </linearGradient>
            <linearGradient id="grad-activity" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#f8fafc"/>
            </linearGradient>

            <!-- Arrow Markers -->
            <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748b"/>
            </marker>
            <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981"/>
            </marker>
            <marker id="arrow-selected" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#2563eb"/>
            </marker>
          </defs>
          <g class="transform-layer">
            <g class="edges-layer"></g>
            <g class="nodes-layer"></g>
          </g>
        </svg>

        <!-- Floating Canvas Controls -->
        <div class="canvas-controls">
          <button class="ctrl-btn" id="btn-zoom-in" title="Zoom In (or Scroll Up)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-zoom-out" title="Zoom Out (or Scroll Down)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-zoom-reset" title="Reset View (100%)">
            <span style="font-size: 11px; font-weight: 700;">1:1</span>
          </button>
          <button class="ctrl-btn" id="btn-fit-view" title="Fit to Workflow">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-toggle-grid" title="Toggle Canvas Grid Style">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          </button>
        </div>

        <!-- Canvas Watermark / Status Badge -->
        <div class="canvas-status-badge" id="canvas-status-badge">
          Status: <span id="status-text">Generated</span>
        </div>
      </div>
    `;

    this.viewport = this.container.querySelector('.canvas-viewport');
    this.svg = this.container.querySelector('.workflow-svg');
    this.transformLayer = this.container.querySelector('.transform-layer');
    this.edgesLayer = this.container.querySelector('.edges-layer');
    this.nodesLayer = this.container.querySelector('.nodes-layer');
    this.statusBadge = this.container.querySelector('#status-text');
    this.zoomIndicator = this.container.querySelector('#canvas-zoom-indicator');
    this.nodeCountBadge = this.container.querySelector('#canvas-node-count');
    this.decisionCountBadge = this.container.querySelector('#canvas-decision-count');
  }

  bindEvents() {
    this.container.querySelector('#btn-zoom-in').addEventListener('click', () => this.zoom(1.15));
    this.container.querySelector('#btn-zoom-out').addEventListener('click', () => this.zoom(0.85));
    this.container.querySelector('#btn-zoom-reset').addEventListener('click', () => this.resetView());
    this.container.querySelector('#btn-fit-view').addEventListener('click', () => this.fitView());

    const gridBtn = this.container.querySelector('#btn-toggle-grid');
    if (gridBtn) {
      gridBtn.addEventListener('click', () => {
        this.gridMode = this.gridMode === 'dots' ? 'clean' : 'dots';
        if (this.gridMode === 'clean') {
          this.viewport.classList.remove('grid-dots');
          this.viewport.style.background = 'var(--bg-body)';
        } else {
          this.viewport.classList.add('grid-dots');
          this.viewport.style.background = '';
        }
      });
    }

    // Panning & dragging
    this.svg.addEventListener('mousedown', (e) => {
      if (e.target === this.svg || e.target === this.transformLayer || e.target.classList.contains('edges-layer')) {
        this.isPanning = true;
        this.panStartX = e.clientX - this.panX;
        this.panStartY = e.clientY - this.panY;
        this.svg.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStartX;
        this.panY = e.clientY - this.panStartY;
        this.applyTransform();
      } else if (this.draggingNode) {
        const svgRect = this.svg.getBoundingClientRect();
        const mouseX = (e.clientX - svgRect.left - this.panX) / this.scale;
        const mouseY = (e.clientY - svgRect.top - this.panY) / this.scale;
        this.draggingNode.x = Math.round(mouseX - this.dragOffsetX);
        this.draggingNode.y = Math.round(mouseY - this.dragOffsetY);
        this.render();
        this.onNodeMove(this.draggingNode);
      }
    });

    window.addEventListener('mouseup', () => {
      this.isPanning = false;
      this.draggingNode = null;
      this.svg.style.cursor = 'grab';
    });

    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      this.zoom(zoomFactor, e.clientX, e.clientY);
    }, { passive: false });
  }

  zoom(factor, clientX, clientY) {
    const oldScale = this.scale;
    const newScale = Math.min(Math.max(this.scale * factor, 0.4), 2.5);
    if (newScale === oldScale) return;

    if (clientX && clientY) {
      const rect = this.svg.getBoundingClientRect();
      const mouseX = clientX - rect.left;
      const mouseY = clientY - rect.top;
      this.panX = mouseX - (mouseX - this.panX) * (newScale / oldScale);
      this.panY = mouseY - (mouseY - this.panY) * (newScale / oldScale);
    }

    this.scale = newScale;
    this.applyTransform();
  }

  resetView() {
    this.scale = 1.0;
    this.panX = 60;
    this.panY = 20;
    this.applyTransform();
  }

  fitView() {
    if (!this.workflow || !this.workflow.nodes || this.workflow.nodes.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    this.workflow.nodes.forEach(n => {
      minX = Math.min(minX, n.x - 110);
      maxX = Math.max(maxX, n.x + 110);
      minY = Math.min(minY, n.y - 45);
      maxY = Math.max(maxY, n.y + 105);
    });

    const w = maxX - minX;
    const h = maxY - minY;
    const svgRect = this.svg.getBoundingClientRect();
    const scaleX = (svgRect.width - 80) / w;
    const scaleY = (svgRect.height - 80) / h;
    this.scale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.45), 1.25);
    this.panX = (svgRect.width - w * this.scale) / 2 - minX * this.scale;
    this.panY = 30;
    this.applyTransform();
  }

  applyTransform() {
    this.transformLayer.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.scale})`);
    if (this.zoomIndicator) {
      this.zoomIndicator.textContent = `${Math.round(this.scale * 100)}%`;
    }
  }

  setWorkflow(workflow) {
    this.workflow = workflow;
    if (workflow) {
      this.statusBadge.textContent = workflow.status || "Generated";
      const badgeParent = this.container.querySelector('#canvas-status-badge');
      badgeParent.className = `canvas-status-badge status-${(workflow.status || 'generated').toLowerCase().replace(/\s+/g, '-')}`;
      
      const nodes = workflow.nodes || [];
      const decisions = nodes.filter(n => n.type === 'decision');
      if (this.nodeCountBadge) this.nodeCountBadge.textContent = `${nodes.length} Nodes`;
      if (this.decisionCountBadge) this.decisionCountBadge.textContent = `${decisions.length} Decisions`;
    }
    this.render();
  }

  selectNode(nodeId) {
    this.selectedNodeId = nodeId;
    this.render();
  }

  highlightNodes(nodeIds) {
    this.highlightedNodeIds = new Set(nodeIds);
    this.render();
  }

  setActivePath(nodeIds) {
    this.activePathNodeIds = nodeIds || [];
    this.render();
  }

  render() {
    if (!this.workflow) return;
    this.renderEdges();
    this.renderNodes();
    this.applyTransform();
  }

  renderEdges() {
    this.edgesLayer.innerHTML = '';
    const nodeMap = new Map(this.workflow.nodes.map(n => [n.id, n]));

    this.workflow.edges.forEach(edge => {
      const source = nodeMap.get(edge.from);
      const target = nodeMap.get(edge.to);
      if (!source || !target) return;

      const isPathActive = this.isEdgeInActivePath(edge.from, edge.to);
      const isSelected = this.selectedNodeId && (edge.from === this.selectedNodeId || edge.to === this.selectedNodeId);

      // Connection coordinates
      const sY = source.type === 'decision' ? source.y + 42 : (source.type === 'start' ? source.y + 22 : source.y + 36);
      const tY = target.type === 'decision' ? target.y - 42 : (target.type === 'start' ? target.y - 22 : target.y - 36);
      const sX = source.x;
      const tX = target.x;

      let d = "";
      if (Math.abs(sX - tX) < 10) {
        d = `M ${sX} ${sY} L ${tX} ${tY}`;
      } else {
        const midY = sY + (tY - sY) * 0.5;
        d = `M ${sX} ${sY} C ${sX} ${midY}, ${tX} ${midY}, ${tX} ${tY}`;
      }

      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "edge-group");

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      
      let strokeColor = "#64748b";
      let strokeWidth = "2";
      let markerUrl = "url(#arrow)";

      if (isPathActive) {
        strokeColor = "#10b981";
        strokeWidth = "3.5";
        markerUrl = "url(#arrow-active)";
        path.setAttribute("class", "edge-path-active");
      } else if (isSelected) {
        strokeColor = "#2563eb";
        strokeWidth = "2.5";
        markerUrl = "url(#arrow-selected)";
      }

      path.setAttribute("stroke", strokeColor);
      path.setAttribute("stroke-width", strokeWidth);
      path.setAttribute("marker-end", markerUrl);
      g.appendChild(path);

      // Edge Label
      if (edge.label && edge.label.trim()) {
        const midX = (sX + tX) / 2;
        const midY = (sY + tY) / 2;

        const labelG = document.createElementNS("http://www.w3.org/2000/svg", "g");
        labelG.setAttribute("transform", `translate(${midX}, ${midY})`);

        const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        const textWidth = Math.max(edge.label.length * 7.5 + 18, 54);
        bg.setAttribute("x", -textWidth / 2);
        bg.setAttribute("y", -11);
        bg.setAttribute("width", textWidth);
        bg.setAttribute("height", 22);
        bg.setAttribute("rx", "11");
        bg.setAttribute("fill", isPathActive ? "#ecfdf5" : "var(--edge-label-bg, #f8fafc)");
        bg.setAttribute("stroke", isPathActive ? "#10b981" : "#cbd5e1");
        bg.setAttribute("stroke-width", "1");
        bg.setAttribute("filter", "url(#node-shadow)");
        labelG.appendChild(bg);

        const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("dominant-baseline", "central");
        txt.setAttribute("font-size", "11px");
        txt.setAttribute("font-weight", "700");
        txt.setAttribute("fill", isPathActive ? "#047857" : "#475569");
        txt.textContent = edge.label;
        labelG.appendChild(txt);

        g.appendChild(labelG);
      }

      this.edgesLayer.appendChild(g);
    });
  }

  isEdgeInActivePath(fromId, toId) {
    if (!this.activePathNodeIds || this.activePathNodeIds.length < 2) return false;
    for (let i = 0; i < this.activePathNodeIds.length - 1; i++) {
      if (this.activePathNodeIds[i] === fromId && this.activePathNodeIds[i + 1] === toId) {
        return true;
      }
    }
    return false;
  }

  renderNodes() {
    this.nodesLayer.innerHTML = '';

    this.workflow.nodes.forEach(node => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", `node-group node-${node.type}`);
      g.setAttribute("transform", `translate(${node.x}, ${node.y})`);
      g.setAttribute("data-node-id", node.id);
      g.style.cursor = "pointer";

      const isSelected = this.selectedNodeId === node.id;
      const isPathActive = this.activePathNodeIds.includes(node.id);

      const hasError = this.workflow.validation_issues?.some(i => i.node_id === node.id && i.level === "Error");
      const hasWarning = this.workflow.validation_issues?.some(i => i.node_id === node.id && i.level === "Warning");

      if (isPathActive) {
        g.setAttribute("filter", "url(#active-path-glow)");
      } else if (isSelected) {
        g.setAttribute("filter", "url(#node-glow)");
      } else if (hasError) {
        g.setAttribute("filter", "url(#error-glow)");
      } else if (hasWarning) {
        g.setAttribute("filter", "url(#warning-glow)");
      } else {
        g.setAttribute("filter", "url(#node-shadow)");
      }

      if (node.type === "start" || node.type === "end") {
        this.renderPillNode(g, node, isSelected, isPathActive);
      } else if (node.type === "decision") {
        this.renderDecisionNode(g, node, isSelected, isPathActive);
      } else {
        this.renderActivityNode(g, node, isSelected, isPathActive, hasWarning || hasError);
      }

      g.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.selectedNodeId = node.id;
        this.draggingNode = node;
        const svgRect = this.svg.getBoundingClientRect();
        const mouseX = (e.clientX - svgRect.left - this.panX) / this.scale;
        const mouseY = (e.clientY - svgRect.top - this.panY) / this.scale;
        this.dragOffsetX = mouseX - node.x;
        this.dragOffsetY = mouseY - node.y;
        this.onNodeSelect(node);
        this.render();
      });

      this.nodesLayer.appendChild(g);
    });
  }

  renderPillNode(g, node, isSelected, isPathActive) {
    const isStart = node.type === "start";
    const bgGrad = isStart ? "url(#grad-start)" : "url(#grad-end)";
    const w = 114;
    const h = 42;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", -w / 2);
    rect.setAttribute("y", -h / 2);
    rect.setAttribute("width", w);
    rect.setAttribute("height", h);
    rect.setAttribute("rx", h / 2);
    rect.setAttribute("fill", bgGrad);
    rect.setAttribute("stroke", isSelected ? "#3b82f6" : "#ffffff");
    rect.setAttribute("stroke-width", isSelected ? "3.5" : "2");
    g.appendChild(rect);

    // Icon (Play triangle for Start, Square for End)
    if (isStart) {
      const playIcon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      playIcon.setAttribute("points", "-30,-6 -18,0 -30,6");
      playIcon.setAttribute("fill", "#ffffff");
      g.appendChild(playIcon);
    } else {
      const stopIcon = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      stopIcon.setAttribute("x", "-32");
      stopIcon.setAttribute("y", "-6");
      stopIcon.setAttribute("width", "11");
      stopIcon.setAttribute("height", "11");
      stopIcon.setAttribute("rx", "2");
      stopIcon.setAttribute("fill", "#ffffff");
      g.appendChild(stopIcon);
    }

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", isStart ? "8" : "6");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("fill", "#ffffff");
    text.setAttribute("font-weight", "800");
    text.setAttribute("font-size", "13px");
    text.setAttribute("letter-spacing", "0.5px");
    text.textContent = node.label.toUpperCase();
    g.appendChild(text);
  }

  renderDecisionNode(g, node, isSelected, isPathActive) {
    const size = 66;
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", `0,${-size} ${size * 1.35},0 0,${size} ${-size * 1.35},0`);
    poly.setAttribute("fill", "url(#grad-decision)");
    poly.setAttribute("stroke", isSelected ? "#2563eb" : (isPathActive ? "#10b981" : "#f59e0b"));
    poly.setAttribute("stroke-width", isSelected ? "3.5" : "2.2");
    g.appendChild(poly);

    // Decision Icon Badge
    const iconG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    iconG.setAttribute("transform", `translate(0, ${-size + 14})`);
    const iconCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    iconCircle.setAttribute("r", "8");
    iconCircle.setAttribute("fill", "#fef3c7");
    iconCircle.setAttribute("stroke", "#f59e0b");
    iconCircle.setAttribute("stroke-width", "1");
    iconG.appendChild(iconCircle);

    const qMark = document.createElementNS("http://www.w3.org/2000/svg", "text");
    qMark.setAttribute("text-anchor", "middle");
    qMark.setAttribute("dominant-baseline", "central");
    qMark.setAttribute("font-size", "10px");
    qMark.setAttribute("font-weight", "800");
    qMark.setAttribute("fill", "#92400e");
    qMark.textContent = "?";
    iconG.appendChild(qMark);
    g.appendChild(iconG);

    // Multi-line wrapped text
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("fill", "#78350f");
    text.setAttribute("font-weight", "700");
    text.setAttribute("font-size", "11px");

    const lines = this.wrapText(node.label, 17);
    const startY = 4 - (lines.length - 1) * 7;
    lines.forEach((line, idx) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttribute("x", 0);
      tspan.setAttribute("y", startY + idx * 14);
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    g.appendChild(text);
  }

  renderActivityNode(g, node, isSelected, isPathActive, hasIssue) {
    const w = 196;
    const h = 74;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", -w / 2);
    rect.setAttribute("y", -h / 2);
    rect.setAttribute("width", w);
    rect.setAttribute("height", h);
    rect.setAttribute("rx", "10");
    rect.setAttribute("fill", "url(#grad-activity)");
    
    let stroke = isSelected ? "#2563eb" : (isPathActive ? "#10b981" : (hasIssue ? "#f59e0b" : "#cbd5e1"));
    rect.setAttribute("stroke", stroke);
    rect.setAttribute("stroke-width", isSelected ? "3.5" : (isPathActive ? "3" : "1.8"));
    g.appendChild(rect);

    // Approval Ribbon/Accent
    if (node.is_approval) {
      const ribbon = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      ribbon.setAttribute("x", -w / 2);
      ribbon.setAttribute("y", -h / 2);
      ribbon.setAttribute("width", 5);
      ribbon.setAttribute("height", h);
      ribbon.setAttribute("rx", "2");
      ribbon.setAttribute("fill", "#8b5cf6");
      g.appendChild(ribbon);
    }

    // Role Tag Badge (FR-05.2, FR-08.2)
    if (node.role && node.role.trim()) {
      const roleG = document.createElementNS("http://www.w3.org/2000/svg", "g");
      roleG.setAttribute("transform", `translate(${-w / 2 + 10}, ${-h / 2 + 12})`);

      const roleBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      const roleWidth = Math.min(node.role.length * 6.5 + 14, w - 24);
      roleBg.setAttribute("x", "0");
      roleBg.setAttribute("y", "0");
      roleBg.setAttribute("width", roleWidth);
      roleBg.setAttribute("height", "16");
      roleBg.setAttribute("rx", "4");
      roleBg.setAttribute("fill", "#eff6ff");
      roleBg.setAttribute("stroke", "#bfdbfe");
      roleBg.setAttribute("stroke-width", "1");
      roleG.appendChild(roleBg);

      const roleText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      roleText.setAttribute("x", roleWidth / 2);
      roleText.setAttribute("y", "8");
      roleText.setAttribute("text-anchor", "middle");
      roleText.setAttribute("dominant-baseline", "central");
      roleText.setAttribute("fill", "#1d4ed8");
      roleText.setAttribute("font-size", "9.5px");
      roleText.setAttribute("font-weight", "700");
      roleText.textContent = node.role.length > 25 ? node.role.slice(0, 23) + "..." : node.role;
      roleG.appendChild(roleText);

      g.appendChild(roleG);
    } else {
      const roleG = document.createElementNS("http://www.w3.org/2000/svg", "g");
      roleG.setAttribute("transform", `translate(${-w / 2 + 10}, ${-h / 2 + 12})`);

      const roleBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      roleBg.setAttribute("x", "0");
      roleBg.setAttribute("y", "0");
      roleBg.setAttribute("width", "86");
      roleBg.setAttribute("height", "16");
      roleBg.setAttribute("rx", "4");
      roleBg.setAttribute("fill", "#fef2f2");
      roleBg.setAttribute("stroke", "#fecaca");
      roleBg.setAttribute("stroke-width", "1");
      roleG.appendChild(roleBg);

      const roleText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      roleText.setAttribute("x", "43");
      roleText.setAttribute("y", "8");
      roleText.setAttribute("text-anchor", "middle");
      roleText.setAttribute("dominant-baseline", "central");
      roleText.setAttribute("fill", "#b91c1c");
      roleText.setAttribute("font-size", "9px");
      roleText.setAttribute("font-weight", "700");
      roleText.textContent = "⚠ Missing Role";
      roleG.appendChild(roleText);

      g.appendChild(roleG);
    }

    // Activity Label
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("fill", "var(--text-primary, #1e293b)");
    text.setAttribute("font-size", "12px");
    text.setAttribute("font-weight", "600");

    const lines = this.wrapText(node.label, 22);
    const startY = 8;
    lines.forEach((line, idx) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttribute("x", 0);
      tspan.setAttribute("y", startY + idx * 15);
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    g.appendChild(text);
  }

  wrapText(str, maxLen) {
    if (!str) return [""];
    const words = str.split(' ');
    const lines = [];
    let currentLine = "";

    words.forEach(word => {
      if ((currentLine + " " + word).trim().length <= maxLen) {
        currentLine = (currentLine + " " + word).trim();
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    });
    if (currentLine) lines.push(currentLine);
    return lines.slice(0, 3);
  }
}
