/**
 * Main Application Orchestrator
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

import { SAMPLE_SOPS } from './sample-data.js';
import { SOPParser } from './parser.js';
import { WorkflowEngine } from './workflow-engine.js';
import { WorkflowValidator } from './validation.js';
import { AmbiguityResolver } from './ambiguity.js';
import { WorkflowTestingEngine } from './testing-engine.js';
import { WorkflowCanvas } from './canvas.js';
import { AuditLogger } from './audit.js';
import { AuthManager, USERS } from './rbac.js';
import { WorkflowExporter } from './exporter.js';

class App {
  constructor() {
    this.parser = new SOPParser();
    this.engine = new WorkflowEngine();
    this.validator = new WorkflowValidator();
    this.ambiguityResolver = new AmbiguityResolver();
    this.tester = new WorkflowTestingEngine();
    this.exporter = new WorkflowExporter();
    this.auditLogger = new AuditLogger();
    this.authManager = new AuthManager(this.auditLogger);

    this.currentSopKey = "purchase_approval";
    this.currentSopData = null;
    this.selectedNode = null;
    this.activeTestScenario = null;
    this.playbackTimer = null;

    this.initDOM();
    this.initCanvas();
    this.bindEvents();
    this.updateUserUI(this.authManager.getCurrentUser());
    this.loadSOP(this.currentSopKey);
  }

  initDOM() {
    this.dom = {
      // Header & Navigation
      navTabs: document.querySelectorAll('.nav-tab-btn'),
      mainTabs: {
        studio: document.getElementById('tab-studio'),
        'worked-example': document.getElementById('tab-worked-example'),
        'srs-explorer': document.getElementById('tab-srs-explorer'),
        'arch-explorer': document.getElementById('tab-arch-explorer'),
        'admin-view': document.getElementById('tab-admin-view')
      },
      selectUserRole: document.getElementById('select-user-role'),
      headerRoleBadge: document.getElementById('header-role-badge'),
      sessionCountdown: document.getElementById('session-countdown'),
      btnSessionTimer: document.getElementById('btn-session-timer'),
      btnThemeToggle: document.getElementById('btn-theme-toggle'),

      // User Profile & RBAC Widget
      btnUserProfile: document.getElementById('btn-user-profile'),
      userAvatarInitials: document.getElementById('user-avatar-initials'),
      userDisplayName: document.getElementById('user-display-name'),
      userProfileDropdown: document.getElementById('user-profile-dropdown'),
      menuUserName: document.getElementById('menu-user-name'),
      menuUserEmail: document.getElementById('menu-user-email'),
      menuUserRoleBadge: document.getElementById('menu-user-role-badge'),
      btnOpenLoginDialog: document.getElementById('btn-open-login-dialog'),
      btnSignOut: document.getElementById('btn-sign-out'),

      // Verification Health Pill
      healthMeterVal: document.getElementById('health-score-val'),
      healthDot: document.getElementById('health-dot'),

      // Context bar
      selectActiveSop: document.getElementById('select-active-sop'),
      subDepartmentTag: document.getElementById('sub-department-tag'),
      btnRunPipeline: document.getElementById('btn-run-pipeline'),
      btnQuickValidate: document.getElementById('btn-quick-validate'),
      btnApproveWorkflow: document.getElementById('btn-approve-workflow'),
      btnExportMenu: document.getElementById('btn-export-menu'),

      // Studio Left
      sopRawInput: document.getElementById('sop-raw-input'),
      sopCharCountPill: document.getElementById('sop-char-count-pill'),
      fileDropzone: document.getElementById('file-dropzone'),
      sopFileInput: document.getElementById('sop-file-input'),
      sentenceListContainer: document.getElementById('sentence-list-container'),
      extractionF1Badge: document.getElementById('extraction-f1-badge'),

      // Studio Center Canvas
      canvasContainer: document.getElementById('canvas-container'),

      // Studio Right Inspector
      inspTabs: document.querySelectorAll('.insp-tab-btn'),
      inspPanes: {
        inspector: document.getElementById('insp-pane-inspector'),
        validation: document.getElementById('insp-pane-validation'),
        ambiguity: document.getElementById('insp-pane-ambiguity'),
        testing: document.getElementById('insp-pane-testing'),
        versions: document.getElementById('insp-pane-versions')
      },
      nodeInspectorEmpty: document.getElementById('node-inspector-empty'),
      nodeInspectorContent: document.getElementById('node-inspector-content'),
      inspNodeId: document.getElementById('insp-node-id'),
      inspNodeType: document.getElementById('insp-node-type'),
      inspNodeLabel: document.getElementById('insp-node-label'),
      inspNodeRole: document.getElementById('insp-node-role'),
      inspRoleGroup: document.getElementById('insp-role-group'),
      inspNodeCondition: document.getElementById('insp-node-condition'),
      inspCondGroup: document.getElementById('insp-cond-group'),
      inspSourceText: document.getElementById('insp-source-text'),
      inspSourceMeta: document.getElementById('insp-source-meta'),
      btnSaveNodeEdits: document.getElementById('btn-save-node-edits'),
      btnDeleteNode: document.getElementById('btn-delete-node'),
      btnAddActivity: document.getElementById('btn-add-activity'),
      btnAddDecision: document.getElementById('btn-add-decision'),
      btnAddEnd: document.getElementById('btn-add-end'),

      // Validation Pane
      valCountBadge: document.getElementById('val-count-badge'),
      valSummaryPill: document.getElementById('val-summary-pill'),
      validationIssuesList: document.getElementById('validation-issues-list'),

      // Ambiguity Pane
      ambiguityItemsList: document.getElementById('ambiguity-items-list'),

      // Testing Pane
      testCoverageBadge: document.getElementById('test-coverage-badge'),
      testScenariosList: document.getElementById('test-scenarios-list'),

      // Versions Pane
      btnSaveNewVersion: document.getElementById('btn-save-new-version'),
      versionHistoryList: document.getElementById('version-history-list'),

      // Worked Example Page button
      btnLoadWorkedExample: document.getElementById('btn-load-worked-example'),

      // Admin Console
      auditLogTbody: document.getElementById('audit-log-tbody'),
      settingUploadLimit: document.getElementById('setting-upload-limit'),
      settingSessionTimeout: document.getElementById('setting-session-timeout'),
      settingNlpService: document.getElementById('setting-nlp-service'),

      // Modals
      modalPipeline: document.getElementById('modal-pipeline'),
      btnCancelPipeline: document.getElementById('btn-cancel-pipeline'),
      modalExport: document.getElementById('modal-export'),
      optExportReport: document.getElementById('opt-export-report'),
      optExportJson: document.getElementById('opt-export-json'),
      optExportSvg: document.getElementById('opt-export-svg'),
      modalClarifyAmbiguity: document.getElementById('modal-clarify-ambiguity'),
      clarifyOriginalSentence: document.getElementById('clarify-original-sentence'),
      clarifyRoleInput: document.getElementById('clarify-role-input'),
      clarifyDeadlineInput: document.getElementById('clarify-deadline-input'),
      clarifyNoteInput: document.getElementById('clarify-note-input'),
      btnSubmitClarification: document.getElementById('btn-submit-clarification'),

      // Auth & Timeout Modals
      modalAuthLogin: document.getElementById('modal-auth-login'),
      btnCloseLoginModal: document.getElementById('btn-close-login-modal'),
      authLoginForm: document.getElementById('auth-login-form'),
      loginEmail: document.getElementById('login-email'),
      loginPassword: document.getElementById('login-password'),
      btnToggleShowPw: document.getElementById('btn-toggle-show-pw'),
      loginErrorAlert: document.getElementById('login-error-alert'),
      modalSessionTimeout: document.getElementById('modal-session-timeout'),
      btnExtendSession: document.getElementById('btn-extend-session'),
      btnTimeoutLogout: document.getElementById('btn-timeout-logout'),

      // Toast Notifications Container
      toastContainer: document.getElementById('toast-container')
    };
  }

  initCanvas() {
    this.canvas = new WorkflowCanvas(this.dom.canvasContainer, {
      onNodeSelect: (node) => this.handleNodeSelected(node),
      onNodeMove: (node) => {
        // trigger re-render of edges
      }
    });
  }

  bindEvents() {
    // Navigation Tabs
    this.dom.navTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.dom.navTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        Object.entries(this.dom.mainTabs).forEach(([k, el]) => {
          if (el) el.style.display = (k === target) ? 'flex' : 'none';
        });

        if (target === 'studio') {
          setTimeout(() => this.canvas.fitView(), 50);
        } else if (target === 'admin-view') {
          this.renderAuditLog();
        }
      });
    });

    // Inspector Tabs
    this.dom.inspTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.dom.inspTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.insp;
        Object.entries(this.dom.inspPanes).forEach(([k, el]) => {
          if (el) el.style.display = (k === target) ? 'flex' : 'none';
        });
      });
    });

    // User Profile Popover Widget (FR-01)
    if (this.dom.btnUserProfile) {
      this.dom.btnUserProfile.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = this.dom.userProfileDropdown.style.display === 'block';
        this.dom.userProfileDropdown.style.display = isOpen ? 'none' : 'block';
      });

      document.addEventListener('click', () => {
        if (this.dom.userProfileDropdown) {
          this.dom.userProfileDropdown.style.display = 'none';
        }
      });

      this.dom.userProfileDropdown.addEventListener('click', (e) => e.stopPropagation());
    }

    // Role Switch Chips inside Profile Popover
    document.querySelectorAll('.role-switch-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const userId = chip.dataset.switchUser;
        this.authManager.setUser(userId);
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        const user = this.authManager.getCurrentUser();
        this.showToast(`Switched active role to ${user.name} (${user.role})`, 'info');
      });
    });

    // Native Hidden Role Switcher sync
    if (this.dom.selectUserRole) {
      this.dom.selectUserRole.addEventListener('change', (e) => {
        this.authManager.setUser(e.target.value);
      });
    }

    // Login Dialog & Modals
    if (this.dom.btnOpenLoginDialog) {
      this.dom.btnOpenLoginDialog.addEventListener('click', () => {
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        this.openLoginModal();
      });
    }

    if (this.dom.btnCloseLoginModal) {
      this.dom.btnCloseLoginModal.addEventListener('click', () => {
        this.dom.modalAuthLogin.style.display = 'none';
      });
    }

    if (this.dom.btnToggleShowPw) {
      this.dom.btnToggleShowPw.addEventListener('click', () => {
        const isPw = this.dom.loginPassword.type === 'password';
        this.dom.loginPassword.type = isPw ? 'text' : 'password';
        this.dom.btnToggleShowPw.textContent = isPw ? 'Hide' : 'Show';
      });
    }

    if (this.dom.authLoginForm) {
      this.dom.authLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = this.dom.loginEmail.value.trim();
        const pw = this.dom.loginPassword.value;
        const res = this.authManager.login(email, pw);
        if (res.success) {
          this.dom.modalAuthLogin.style.display = 'none';
          this.dom.loginErrorAlert.style.display = 'none';
          this.showToast(`Welcome back, ${res.user.name}! (${res.user.role})`, 'success');
        } else {
          this.dom.loginErrorAlert.textContent = res.message;
          this.dom.loginErrorAlert.style.display = 'block';
        }
      });
    }

    // 1-Click Fast Demo Persona Login Buttons
    document.querySelectorAll('.btn-demo-persona').forEach(btn => {
      btn.addEventListener('click', () => {
        const personaId = btn.dataset.persona;
        const user = USERS.find(u => u.id === personaId);
        if (user) {
          this.dom.loginEmail.value = user.email;
          this.dom.loginPassword.value = user.password;
          const res = this.authManager.login(user.email, user.password);
          if (res.success) {
            this.dom.modalAuthLogin.style.display = 'none';
            this.dom.loginErrorAlert.style.display = 'none';
            this.showToast(`Signed in as ${user.name} (${user.role})`, 'success');
          }
        }
      });
    });

    // Sign Out Handlers
    if (this.dom.btnSignOut) {
      this.dom.btnSignOut.addEventListener('click', () => {
        this.authManager.logout();
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        this.openLoginModal();
        this.showToast('You have signed out. Please sign in to continue.', 'info');
      });
    }

    // Session Timer Handlers (FR-01.5)
    if (this.dom.btnSessionTimer) {
      this.dom.btnSessionTimer.addEventListener('click', () => {
        this.authManager.resetSession();
        this.showToast('Active session extended to 30:00 (FR-01.5)', 'info');
      });
    }

    this.authManager.onSessionExpire = () => {
      if (this.dom.modalSessionTimeout) {
        this.dom.modalSessionTimeout.style.display = 'flex';
      }
    };

    if (this.dom.btnExtendSession) {
      this.dom.btnExtendSession.addEventListener('click', () => {
        this.authManager.resetSession();
        this.dom.modalSessionTimeout.style.display = 'none';
        this.showToast('Session refreshed successfully', 'success');
      });
    }

    if (this.dom.btnTimeoutLogout) {
      this.dom.btnTimeoutLogout.addEventListener('click', () => {
        this.authManager.logout();
        this.dom.modalSessionTimeout.style.display = 'none';
        this.openLoginModal();
      });
    }

    this.authManager.onUserChange = (user) => {
      this.updateUserUI(user);
    };

    this.authManager.onSessionTick = (remainingSec) => {
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      this.dom.sessionCountdown.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    // Dark Mode Toggle
    this.dom.btnThemeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-theme');
      this.canvas.render();
      this.showToast(`Switched to ${document.body.classList.contains('dark-theme') ? 'Dark' : 'Light'} theme`, 'info', 1800);
    });

    // Real-time SOP Text Stats (Word & Character Counter)
    this.dom.sopRawInput.addEventListener('input', () => {
      this.updateWordCount();
    });

    // SOP Selector
    this.dom.selectActiveSop.addEventListener('change', (e) => {
      this.loadSOP(e.target.value);
    });

    // File Upload dropzone
    this.dom.fileDropzone.addEventListener('click', () => {
      this.dom.sopFileInput.click();
    });

    this.dom.sopFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Validate file size limit (FR-03.6 - 20 MB)
      const maxMb = parseInt(this.dom.settingUploadLimit.value) || 20;
      if (file.size > maxMb * 1024 * 1024) {
        this.showToast(`Upload Rejected: File size (${(file.size / 1024 / 1024).toFixed(1)} MB) exceeds the ${maxMb} MB administrator limit (FR-03.6).`, 'error', 6000);
        return;
      }

      const reader = new FileReader();
      reader.onload = (evt) => {
        this.dom.sopRawInput.value = evt.target.result;
        this.runPipeline();
      };
      reader.readAsText(file);
    });

    // Buttons
    this.dom.btnRunPipeline.addEventListener('click', () => this.runPipeline());
    this.dom.btnQuickValidate.addEventListener('click', () => this.runValidation());
    this.dom.btnApproveWorkflow.addEventListener('click', () => this.handleApproveWorkflow());
    this.dom.btnExportMenu.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'flex';
    });

    // Inspector Node Edits
    this.dom.btnSaveNodeEdits.addEventListener('click', () => this.saveNodeEdits());
    this.dom.btnDeleteNode.addEventListener('click', () => this.deleteSelectedNode());

    // Add Nodes
    this.dom.btnAddActivity.addEventListener('click', () => this.addNewNode('activity'));
    this.dom.btnAddDecision.addEventListener('click', () => this.addNewNode('decision'));
    this.dom.btnAddEnd.addEventListener('click', () => this.addNewNode('end'));

    // Save Version
    this.dom.btnSaveNewVersion.addEventListener('click', () => this.saveNewVersionManually());

    // Worked Example Page Action
    if (this.dom.btnLoadWorkedExample) {
      this.dom.btnLoadWorkedExample.addEventListener('click', () => {
        this.dom.selectActiveSop.value = "purchase_approval";
        this.loadSOP("purchase_approval");
        document.querySelector('.nav-tab-btn[data-tab="studio"]').click();
      });
    }

    // Export Options
    this.dom.optExportReport.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      const tests = this.tester.generateTestScenarios(this.engine.currentWorkflow);
      this.exporter.generateHTMLReport(
        this.engine.currentWorkflow,
        this.currentSopData,
        tests,
        this.engine.currentWorkflow.validation_issues
      );
    });

    this.dom.optExportJson.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      this.exporter.exportJSON(this.engine.currentWorkflow, this.currentSopData);
      this.auditLogger.log("EXPORT_JSON", this.engine.currentWorkflow.id, "Exported workflow graph as JSON", this.authManager.getCurrentUser());
    });

    this.dom.optExportSvg.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      this.exporter.exportSVG(this.canvas.svg, this.currentSopData.title);
      this.auditLogger.log("EXPORT_SVG", this.engine.currentWorkflow.id, "Exported visual flowchart as SVG", this.authManager.getCurrentUser());
    });

    // Ambiguity Modal
    this.dom.btnSubmitClarification.addEventListener('click', () => this.submitAmbiguityClarification());
    this.dom.btnCancelPipeline.addEventListener('click', () => {
      this.dom.modalPipeline.style.display = 'none';
    });

    // System Settings change
    this.dom.settingSessionTimeout.addEventListener('change', (e) => {
      const mins = parseInt(e.target.value) || 30;
      this.authManager.sessionMinutes = mins;
      this.authManager.resetSession();
      this.auditLogger.log("UPDATE_SETTINGS", "session_timeout", `Configured session timeout to ${mins} mins`, this.authManager.getCurrentUser());
    });

    this.auditLogger.subscribe(() => this.renderAuditLog());
  }

  updateUserUI(user) {
    if (!user) {
      if (this.dom.userDisplayName) this.dom.userDisplayName.textContent = "Sign In";
      if (this.dom.userAvatarInitials) this.dom.userAvatarInitials.textContent = "?";
      if (this.dom.headerRoleBadge) {
        this.dom.headerRoleBadge.textContent = "Guest";
        this.dom.headerRoleBadge.className = "role-badge role-user";
      }
      this.dom.btnApproveWorkflow.style.opacity = '0.4';
      this.dom.btnApproveWorkflow.title = "Access Denied: Please sign in to approve (FR-13.4)";
      return;
    }

    if (this.dom.headerRoleBadge) {
      this.dom.headerRoleBadge.textContent = user.role.split('/')[0].trim();
      this.dom.headerRoleBadge.className = `role-badge ${user.role === 'Administrator' ? 'role-admin' : (user.role.includes('Reviewer') ? 'role-reviewer' : 'role-user')
        }`;
    }

    if (this.dom.userDisplayName) {
      this.dom.userDisplayName.textContent = user.name.split('(')[0].trim();
    }

    if (this.dom.userAvatarInitials) {
      this.dom.userAvatarInitials.textContent = this.authManager.getInitials(user.name);
      if (user.avatarColor) {
        this.dom.userAvatarInitials.style.background = user.avatarColor;
      }
    }

    if (this.dom.menuUserName) this.dom.menuUserName.textContent = user.name;
    if (this.dom.menuUserEmail) this.dom.menuUserEmail.textContent = user.email;
    if (this.dom.menuUserRoleBadge) {
      this.dom.menuUserRoleBadge.textContent = user.role;
      this.dom.menuUserRoleBadge.className = `role-badge ${user.role === 'Administrator' ? 'role-admin' : (user.role.includes('Reviewer') ? 'role-reviewer' : 'role-user')
        }`;
    }

    if (this.dom.selectUserRole) {
      this.dom.selectUserRole.value = user.id;
    }

    // Enable / disable Approve button based on RBAC (Section 11.2)
    const canApprove = this.authManager.canApproveWorkflow();
    this.dom.btnApproveWorkflow.style.opacity = canApprove ? '1' : '0.4';
    this.dom.btnApproveWorkflow.title = canApprove
      ? "Approve Workflow (Reviewer / Approver, FR-13)"
      : "Access Denied: Only Reviewer / Approver can approve (FR-13.4)";
  }

  openLoginModal() {
    if (this.dom.modalAuthLogin) {
      this.dom.loginErrorAlert.style.display = 'none';
      this.dom.modalAuthLogin.style.display = 'flex';
      this.dom.loginEmail.focus();
    }
  }

  showToast(message, type = 'info', duration = 3200) {
    if (!this.dom.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast-item ${type}`;

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else if (type === 'warning') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    } else if (type === 'error') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    } else {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--brand-primary)" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${iconSvg}</div>
      <div style="flex: 1; line-height: 1.35;">${message}</div>
    `;

    this.dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 250);
    }, duration);
  }

  updateWordCount() {
    const text = this.dom.sopRawInput?.value || "";
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const readMin = Math.max(1, Math.ceil(words / 180));
    if (this.dom.sopCharCountPill) {
      this.dom.sopCharCountPill.textContent = `${words} words • ${chars} chars • ~${readMin} min read`;
    }
  }

  updateHealthScore(issues) {
    if (!this.dom.healthMeterVal || !this.dom.healthDot) return;
    const totalIssues = (issues || []).length;
    const errors = (issues || []).filter(i => i.level === "Error").length;
    const warnings = (issues || []).filter(i => i.level === "Warning").length;

    let score = 100;
    let label = "100% Sound";
    let dotClass = "health-dot";

    if (errors > 0) {
      score = Math.max(35, 100 - (errors * 20 + warnings * 8));
      label = `${score}% Critical`;
      dotClass = "health-dot error";
    } else if (warnings > 0) {
      score = Math.max(65, 100 - (warnings * 9));
      label = `${score}% Sound`;
      dotClass = "health-dot warning";
    }

    this.dom.healthMeterVal.textContent = label;
    this.dom.healthDot.className = dotClass;
  }

  loadSOP(key) {
    this.currentSopKey = key;
    if (key === "custom") {
      this.dom.sopRawInput.value = "";
      this.dom.subDepartmentTag.textContent = "Custom Project";
      return;
    }

    const sample = SAMPLE_SOPS[key];
    if (!sample) return;

    this.currentSopData = JSON.parse(JSON.stringify(sample));
    this.dom.sopRawInput.value = sample.raw_text;
    this.dom.subDepartmentTag.textContent = sample.department;

    // Load workflow into engine
    this.engine.currentWorkflow = JSON.parse(JSON.stringify(sample.workflow));
    this.engine.versionHistory = [{
      version_no: sample.workflow.version,
      version_id: "v_init",
      status: sample.workflow.status,
      timestamp: "Initial generation",
      change_note: "Loaded from preset specification",
      data: JSON.parse(JSON.stringify(sample.workflow))
    }];

    this.ambiguityResolver.setAmbiguities(sample.validation_issues.filter(i => i.rule_code === "V-10"));

    // Render sentences & canvas
    this.renderSentences(sample.sentences);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.canvas.fitView();
    this.updateWordCount();

    this.runValidation();
    this.renderTestScenarios();
    this.renderVersionHistory();

    this.auditLogger.log("LOAD_SOP", sample.id, `Loaded SOP: ${sample.title}`, this.authManager.getCurrentUser());
  }

  renderSentences(sentences) {
    this.dom.sentenceListContainer.innerHTML = '';
    sentences.forEach(s => {
      const card = document.createElement('div');
      card.className = 'sentence-item-card';
      card.dataset.sentenceId = s.id;

      card.innerHTML = `
        <div>
          <span class="sentence-seq-badge">S${s.seq}</span>
          <span>${s.text}</span>
        </div>
        <div class="sentence-meta">
          <span>Offsets: [${s.start}..${s.end}]</span>
          <span>Trace link</span>
        </div>
      `;

      // Bi-directional Traceability: Click sentence -> highlight nodes on canvas (FR-09.2)
      card.addEventListener('click', () => {
        document.querySelectorAll('.sentence-item-card').forEach(c => c.classList.remove('active-trace'));
        card.classList.add('active-trace');

        // Find nodes matching this sentence
        const items = this.currentSopData?.extracted_items?.filter(it => it.sentence_id === s.id) || [];
        const itemIds = new Set(items.map(it => it.id));
        const matchingNodes = this.engine.currentWorkflow?.nodes.filter(n => itemIds.has(n.item_id)) || [];

        if (matchingNodes.length > 0) {
          this.canvas.highlightNodes(matchingNodes.map(n => n.id));
          this.handleNodeSelected(matchingNodes[0]);
        }
      });

      this.dom.sentenceListContainer.appendChild(card);
    });
  }

  handleNodeSelected(node) {
    this.selectedNode = node;
    this.dom.nodeInspectorEmpty.style.display = 'none';
    this.dom.nodeInspectorContent.style.display = 'flex';

    this.dom.inspNodeId.value = node.id;
    this.dom.inspNodeType.value = node.type.toUpperCase();
    this.dom.inspNodeLabel.value = node.label;
    this.dom.inspNodeRole.value = node.role || "";
    this.dom.inspNodeCondition.value = node.condition || "";

    if (node.type === "decision") {
      this.dom.inspCondGroup.style.display = 'flex';
      this.dom.inspRoleGroup.style.display = 'none';
    } else {
      this.dom.inspCondGroup.style.display = 'none';
      this.dom.inspRoleGroup.style.display = 'flex';
    }

    // Bi-directional Traceability: Highlight source sentence (FR-09)
    const item = this.currentSopData?.extracted_items?.find(it => it.id === node.item_id);
    const sentence = this.currentSopData?.sentences?.find(s => s.id === item?.sentence_id);

    if (sentence) {
      this.dom.inspSourceText.textContent = `"${sentence.text}"`;
      this.dom.inspSourceMeta.textContent = `Confidence: ${Math.round((item.confidence || 0.95) * 100)}% • Sentence S${sentence.seq}`;

      // Highlight sentence card in left panel
      document.querySelectorAll('.sentence-item-card').forEach(c => {
        c.classList.toggle('active-trace', c.dataset.sentenceId === sentence.id);
      });
    } else {
      this.dom.inspSourceText.textContent = node.type === "start" || node.type === "end" ? "Process Boundary (Synthesized)" : "Manual Node / No source sentence link";
      this.dom.inspSourceMeta.textContent = "Synthesized element (FR-07.6)";
      document.querySelectorAll('.sentence-item-card').forEach(c => c.classList.remove('active-trace'));
    }
  }

  saveNodeEdits() {
    if (!this.selectedNode) return;
    const updates = {
      label: this.dom.inspNodeLabel.value,
      role: this.dom.inspNodeRole.value,
      condition: this.dom.inspNodeCondition.value
    };

    this.engine.updateNode(this.selectedNode.id, updates, this.authManager.getCurrentUser().role);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("EDIT_NODE", this.selectedNode.id, `Updated node: ${updates.label}`, this.authManager.getCurrentUser());
  }

  deleteSelectedNode() {
    if (!this.selectedNode) return;
    if (this.selectedNode.type === "start") {
      this.showToast('Cannot delete the Start node — violates Validation Rule V-01.', 'error', 5000);
      return;
    }
    const id = this.selectedNode.id;
    this.engine.deleteNode(id);
    this.selectedNode = null;
    this.dom.nodeInspectorEmpty.style.display = 'block';
    this.dom.nodeInspectorContent.style.display = 'none';
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("DELETE_NODE", id, "Deleted workflow node", this.authManager.getCurrentUser());
  }

  addNewNode(type) {
    const id = `n_${type}_${Date.now().toString(36)}`;
    const y = (this.engine.currentWorkflow.nodes[this.engine.currentWorkflow.nodes.length - 1]?.y || 100) + 90;
    const newNode = {
      id: id,
      type: type,
      label: type === 'decision' ? 'New Decision?' : (type === 'end' ? 'End' : 'New Activity'),
      role: type === 'activity' ? 'Procurement Officer' : '',
      x: 380,
      y: y,
      item_id: null
    };

    this.engine.addNode(newNode);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.handleNodeSelected(newNode);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("ADD_NODE", id, `Added new ${type} node`, this.authManager.getCurrentUser());
  }

  runValidation() {
    if (!this.engine.currentWorkflow) return;
    const unresolved = this.ambiguityResolver.getOpenAmbiguities();
    const issues = this.validator.validate(this.engine.currentWorkflow, unresolved);
    this.engine.currentWorkflow.validation_issues = issues;

    // Update Badges
    const errors = issues.filter(i => i.level === "Error").length;
    const warnings = issues.filter(i => i.level === "Warning").length;

    this.dom.valCountBadge.textContent = issues.length;
    this.dom.valSummaryPill.textContent = `${errors} Errors, ${warnings} Warnings`;
    this.dom.valSummaryPill.style.color = errors > 0 ? 'var(--danger-text)' : (warnings > 0 ? 'var(--warning-text)' : 'var(--success-text)');
    this.updateHealthScore(issues);

    // Render list
    this.dom.validationIssuesList.innerHTML = '';
    if (issues.length === 0) {
      this.dom.validationIssuesList.innerHTML = `
        <div class="issue-card info" style="text-align: center;">
          ✓ All rules V-01 through V-11 passed! The workflow is structurally sound and ready for approval.
        </div>
      `;
    } else {
      issues.forEach(iss => {
        const card = document.createElement('div');
        card.className = `issue-card ${iss.level.toLowerCase()}`;

        let quickFixBtn = "";
        if (iss.rule_code === "V-08") {
          quickFixBtn = `<button class="btn-action" style="font-size: 10.5px; padding: 2px 8px; margin-top: 4px;" data-fix-node="${iss.node_id}">Quick Fix: Assign Role</button>`;
        } else if (iss.rule_code === "V-10") {
          quickFixBtn = `<button class="btn-action" style="font-size: 10.5px; padding: 2px 8px; margin-top: 4px;" data-clarify="${iss.sentence_id}">Review &amp; Clarify</button>`;
        }

        card.innerHTML = `
          <div class="issue-header">
            <span class="issue-badge">${iss.rule_code} &bull; ${iss.level}</span>
            <span style="font-size: 10.5px;">${iss.node_id || 'Global'}</span>
          </div>
          <div>${iss.message}</div>
          ${quickFixBtn}
        `;

        // Handle quick fix clicks
        const fixBtn = card.querySelector('[data-fix-node]');
        if (fixBtn) {
          fixBtn.addEventListener('click', () => {
            const node = this.engine.currentWorkflow.nodes.find(n => n.id === iss.node_id);
            if (node) {
              node.role = "Procurement Officer"; // Section 12.2 resolution example
              this.canvas.setWorkflow(this.engine.currentWorkflow);
              this.runValidation();
              this.auditLogger.log("FIX_VALIDATION", iss.node_id, "Assigned Procurement Officer role to resolve V-08", this.authManager.getCurrentUser());
            }
          });
        }

        const clarifyBtn = card.querySelector('[data-clarify]');
        if (clarifyBtn) {
          clarifyBtn.addEventListener('click', () => {
            this.openClarifyModal(iss.sentence_id);
          });
        }

        this.dom.validationIssuesList.appendChild(card);
      });
    }

    this.renderAmbiguities();
  }

  renderAmbiguities() {
    this.dom.ambiguityItemsList.innerHTML = '';
    const items = this.ambiguityResolver.ambiguities;

    if (items.length === 0) {
      this.dom.ambiguityItemsList.innerHTML = `<div style="font-size: 12px; color: var(--text-muted); text-align: center; padding: 20px;">No ambiguous statements detected.</div>`;
      return;
    }

    items.forEach(amb => {
      const card = document.createElement('div');
      card.className = `issue-card ${amb.state === 'open' ? 'warning' : 'info'}`;
      card.innerHTML = `
        <div class="issue-header">
          <span class="issue-badge">${amb.rule_code || 'V-10'} &bull; ${amb.state.toUpperCase()}</span>
          <span style="font-size: 11px;">Confidence: ${Math.round((amb.confidence || 0.55) * 100)}%</span>
        </div>
        <div style="font-style: italic;">"${amb.text}"</div>
        <div style="font-size: 11px; opacity: 0.85;">${amb.reason}</div>
        ${amb.state === 'open' ? `
          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <button class="btn-action btn-primary" style="font-size: 11px; padding: 3px 8px;" data-act="clarify">Clarify / Fix</button>
            <button class="btn-action" style="font-size: 11px; padding: 3px 8px;" data-act="accept">Accept</button>
            <button class="btn-action" style="font-size: 11px; padding: 3px 8px; color: #ef4444;" data-act="reject">Reject</button>
          </div>
        ` : `
          <div style="font-size: 11px; color: #16a34a; font-weight: 600; margin-top: 4px;">
            ✓ ${amb.resolutionNote || 'Resolved by reviewer'} (${amb.resolvedBy || ''})
          </div>
        `}
      `;

      const clarifyBtn = card.querySelector('[data-act="clarify"]');
      if (clarifyBtn) {
        clarifyBtn.addEventListener('click', () => this.openClarifyModal(amb.sentence_id));
      }

      const acceptBtn = card.querySelector('[data-act="accept"]');
      if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
          this.ambiguityResolver.resolve(amb.sentence_id, "kept", { note: "Accepted as stated without modifications" }, this.authManager.getCurrentUser());
          this.runValidation();
          this.auditLogger.log("ACCEPT_AMBIGUITY", amb.sentence_id, "Accepted ambiguity statement as-is", this.authManager.getCurrentUser());
        });
      }

      const rejectBtn = card.querySelector('[data-act="reject"]');
      if (rejectBtn) {
        rejectBtn.addEventListener('click', () => {
          this.ambiguityResolver.resolve(amb.sentence_id, "rejected", { note: "Rejected vague statement from process scope" }, this.authManager.getCurrentUser());
          this.runValidation();
          this.auditLogger.log("REJECT_AMBIGUITY", amb.sentence_id, "Rejected vague statement", this.authManager.getCurrentUser());
        });
      }

      this.dom.ambiguityItemsList.appendChild(card);
    });
  }

  openClarifyModal(sentenceId) {
    if (!this.authManager.canResolveAmbiguities()) {
      this.showToast('Access Denied — only a Reviewer / Approver can resolve ambiguities (§11.2 Permission Matrix).', 'error', 6000);
      return;
    }
    const sentence = this.currentSopData?.sentences?.find(s => s.id === sentenceId);
    this.currentClarifyingSentenceId = sentenceId;
    this.dom.clarifyOriginalSentence.textContent = sentence ? `"${sentence.text}"` : "Target statement";
    this.dom.modalClarifyAmbiguity.style.display = 'flex';
  }

  submitAmbiguityClarification() {
    const role = this.dom.clarifyRoleInput.value.trim() || "Procurement Officer";
    const deadline = this.dom.clarifyDeadlineInput.value.trim() || "Within 48 hours";
    const note = this.dom.clarifyNoteInput.value.trim() || `Assigned role ${role} with SLA: ${deadline}`;

    this.ambiguityResolver.resolve(this.currentClarifyingSentenceId, "resolved", { note: note }, this.authManager.getCurrentUser());
    this.dom.modalClarifyAmbiguity.style.display = 'none';
    this.runValidation();
    this.auditLogger.log("RESOLVE_AMBIGUITY", this.currentClarifyingSentenceId, note, this.authManager.getCurrentUser());
  }

  renderTestScenarios() {
    const result = this.tester.generateTestScenarios(this.engine.currentWorkflow);
    this.dom.testCoverageBadge.textContent = `${result.coveragePercent}% COVERAGE`;
    this.dom.testScenariosList.innerHTML = '';

    result.scenarios.forEach(ts => {
      const card = document.createElement('div');
      card.className = 'test-card';
      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <strong style="color: var(--brand-primary);">${ts.id}</strong>
          <span style="font-size: 10px; background: #ecfdf5; color: #065f46; padding: 2px 6px; border-radius: 4px; font-weight: 700;">READY</span>
        </div>
        <div style="font-weight: 600; margin-bottom: 2px;">${ts.name}</div>
        <div style="font-size: 11px; color: var(--text-muted); font-family: monospace; background: var(--bg-hover); padding: 4px; border-radius: 4px; margin: 4px 0;">
          ${ts.input}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
          <span style="font-size: 10.5px; color: var(--text-muted);">${ts.expected_path.length} steps</span>
          <button class="btn-action btn-primary" style="font-size: 10.5px; padding: 2px 8px;" data-play-test="${ts.id}">
            Run / Play Path
          </button>
        </div>
      `;

      card.querySelector('[data-play-test]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.playTestScenario(ts);
      });

      this.dom.testScenariosList.appendChild(card);
    });
  }

  playTestScenario(ts) {
    if (this.playbackTimer) clearInterval(this.playbackTimer);

    // Highlight active card
    document.querySelectorAll('.test-card').forEach(c => c.classList.remove('active-test'));
    const cards = Array.from(document.querySelectorAll('.test-card'));
    const targetCard = cards.find(c => c.textContent.includes(ts.id));
    if (targetCard) targetCard.classList.add('active-test');

    // Step-by-step path lighting
    let step = 0;
    const path = ts.expected_path;
    this.canvas.setActivePath([]);

    this.playbackTimer = setInterval(() => {
      step++;
      const currentSubPath = path.slice(0, step);
      this.canvas.setActivePath(currentSubPath);

      if (step >= path.length) {
        clearInterval(this.playbackTimer);
      }
    }, 450);

    this.auditLogger.log("EXECUTE_TEST", ts.id, `Simulated execution test scenario: ${ts.name}`, this.authManager.getCurrentUser());
  }

  renderVersionHistory() {
    this.dom.versionHistoryList.innerHTML = '';
    const versions = this.engine.versionHistory;

    versions.forEach(v => {
      const item = document.createElement('div');
      item.className = 'sentence-item-card';
      item.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="color: var(--brand-primary);">${v.version_no}</strong>
          <span class="status-pill ${v.status === 'Approved' ? 'status-approved' : 'status-review'}" style="font-size: 10px; padding: 1px 8px;">${v.status}</span>
        </div>
        <div style="font-size: 11.5px; margin-top: 4px;">${v.change_note}</div>
        <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 4px;">${v.timestamp}</div>
      `;
      this.dom.versionHistoryList.appendChild(item);
    });
  }

  saveNewVersionManually() {
    const nextVer = `v${this.engine.versionHistory.length + 1}.0`;
    this.engine.currentWorkflow.version = nextVer;
    this.engine.versionHistory.unshift({
      version_no: nextVer,
      version_id: `v_${Date.now().toString(36)}`,
      status: this.engine.currentWorkflow.status,
      timestamp: new Date().toLocaleTimeString(),
      change_note: `Manual version snapshot saved by ${this.authManager.getCurrentUser().name}`,
      data: JSON.parse(JSON.stringify(this.engine.currentWorkflow))
    });
    this.renderVersionHistory();
    this.auditLogger.log("MANUAL_VERSION", nextVer, "Created new workflow version snapshot", this.authManager.getCurrentUser());
  }

  handleApproveWorkflow() {
    if (!this.authManager.canApproveWorkflow()) {
      this.showToast("Access Denied: Only a user with role 'Reviewer / Approver' can formally approve a workflow (FR-13.4, NFR-12).", "error", 4000);
      return;
    }

    const issues = this.engine.currentWorkflow.validation_issues || [];
    const errors = issues.filter(i => i.level === "Error").length;
    if (errors > 0) {
      this.showToast(`Cannot Approve: Workflow has ${errors} validation Error(s). All errors must be corrected before approval (Section 6.4).`, "error", 4000);
      return;
    }

    const res = this.engine.approveWorkflow(this.authManager.getCurrentUser().name);
    if (res.success) {
      this.canvas.setWorkflow(this.engine.currentWorkflow);
      this.renderVersionHistory();
      this.auditLogger.log("APPROVE_WORKFLOW", this.engine.currentWorkflow.id, "Explicitly approved workflow (FR-13.2)", this.authManager.getCurrentUser());
      this.showToast("✓ Workflow officially Approved! Status updated to Approved.", "success", 4000);
    }
  }

  runPipeline() {
    const rawText = this.dom.sopRawInput.value.trim();
    if (!rawText) {
      this.showToast('Please enter or paste SOP document text before running the pipeline.', 'warning', 5000);
      return;
    }

    // Show Pipeline modal
    this.dom.modalPipeline.style.display = 'flex';
    const steps = [1, 2, 3, 4, 5, 6];
    steps.forEach(i => {
      const ind = document.getElementById(`ind-${i}`);
      if (ind) {
        ind.className = 'step-indicator';
        ind.textContent = i;
      }
    });

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep > 1) {
        const prevInd = document.getElementById(`ind-${currentStep - 1}`);
        if (prevInd) {
          prevInd.className = 'step-indicator done';
          prevInd.textContent = '✓';
        }
      }

      const currInd = document.getElementById(`ind-${currentStep}`);
      if (currInd) {
        currInd.className = 'step-indicator active';
      }

      if (currentStep >= 6) {
        clearInterval(interval);
        setTimeout(() => {
          this.dom.modalPipeline.style.display = 'none';
          this.finalizePipelineConversion(rawText);
        }, 500);
      }
    }, 350);
  }

  finalizePipelineConversion(rawText) {
    // Step 1 to 4: Parse & Segment
    const sentences = this.parser.segmentSentences(rawText);
    const extraction = this.parser.extractInformation(sentences);

    this.currentSopData = {
      id: `sop_${Date.now().toString(36)}`,
      title: "Synthesized Standard Operating Procedure",
      department: "General Operations",
      version: "v1.0",
      raw_text: rawText,
      sentences: extraction.sentences,
      extracted_items: extraction.extractedItems
    };

    // Step 5: Build workflow graph
    const workflow = this.engine.generateFromExtraction({
      sentences: extraction.sentences,
      extractedItems: extraction.extractedItems,
      ambiguities: extraction.ambiguities
    });

    this.ambiguityResolver.setAmbiguities(extraction.ambiguities);

    // Step 6 & 7: Render sentences, canvas, validation, tests
    this.renderSentences(extraction.sentences);
    this.canvas.setWorkflow(workflow);
    this.canvas.fitView();
    this.runValidation();
    this.renderTestScenarios();
    this.renderVersionHistory();

    this.auditLogger.log("PIPELINE_COMPLETE", workflow.id, `Parsed ${sentences.length} sentences into ${workflow.nodes.length} nodes`, this.authManager.getCurrentUser());
  }

  renderAuditLog() {
    if (!this.dom.auditLogTbody) return;
    this.dom.auditLogTbody.innerHTML = '';
    const logs = this.auditLogger.getLogs();

    logs.forEach(l => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><small>${l.timestamp}</small></td>
        <td><strong>${l.user_name}</strong><br><span style="font-size: 10px; color: var(--text-muted);">${l.user_role}</span></td>
        <td><code>${l.action}</code></td>
        <td>${l.target}</td>
        <td>${l.details}</td>
      `;
      this.dom.auditLogTbody.appendChild(tr);
    });
  }
}

// Bootstrap application on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
