/**
 * Role-Based Access Control (RBAC) & Session Management
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-01, FR-17, and Section 11.2 (Who can do what)
 */

export const USERS = [
  {
    id: "u_admin",
    name: "Prof. Dhruba K. Bhattacharyya",
    email: "dhruba@tezu.ernet.in",
    password: "admin123",
    role: "Administrator",
    department: "Computer Science & Engineering",
    designation: "Faculty Advisor & System Admin",
    avatarColor: "#dc2626"
  },
  {
    id: "u_rev",
    name: "Abhijit Sinha (CSM25051)",
    email: "abhijit@tezu.ernet.in",
    password: "rev123",
    role: "Reviewer / Approver",
    department: "Computer Science & Engineering",
    designation: "Lead Workflow Reviewer",
    avatarColor: "#d97706"
  },
  {
    id: "u_user1",
    name: "Meenakshi Bordoloi (CSM25036)",
    email: "meenakshi@tezu.ernet.in",
    password: "user123",
    role: "General User",
    department: "Computer Science & Engineering",
    designation: "Process Analyst",
    avatarColor: "#2563eb"
  },
  {
    id: "u_user2",
    name: "Pragyan Deori (CSM25037)",
    email: "pragyan@tezu.ernet.in",
    password: "user123",
    role: "General User",
    department: "Computer Science & Engineering",
    designation: "Quality Specialist",
    avatarColor: "#059669"
  }
];

export class AuthManager {
  constructor(auditLogger) {
    this.auditLogger = auditLogger;
    
    // Check saved session in localStorage
    const savedUserId = localStorage.getItem('sop_user_id');
    const matchedUser = USERS.find(u => u.id === savedUserId);
    this.currentUser = matchedUser || USERS[1]; // Default to Reviewer for immediate full interactive review

    this.sessionMinutes = 30; // FR-01.5 default: 30 minutes
    this.remainingSeconds = this.sessionMinutes * 60;
    this.timerInterval = null;
    this.onSessionTick = null;
    this.onUserChange = null;
    this.onSessionExpire = null;

    this.startSessionTimer();
  }

  startSessionTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.remainingSeconds--;
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0;
        if (this.onSessionTick) this.onSessionTick(this.remainingSeconds);
        if (this.onSessionExpire) this.onSessionExpire();
      } else {
        if (this.onSessionTick) this.onSessionTick(this.remainingSeconds);
      }
    }, 1000);
  }

  resetSession() {
    this.remainingSeconds = this.sessionMinutes * 60;
  }

  setSessionMinutes(mins) {
    this.sessionMinutes = Math.max(1, parseInt(mins) || 30);
    this.resetSession();
  }

  login(email, password) {
    const trimmedEmail = (email || "").trim().toLowerCase();
    const user = USERS.find(u => u.email.toLowerCase() === trimmedEmail);
    if (!user) {
      return { success: false, message: "No account found with this university email address." };
    }
    if (user.password !== password) {
      return { success: false, message: "Incorrect password. Default credentials are listed below." };
    }

    this.currentUser = user;
    localStorage.setItem('sop_user_id', user.id);
    localStorage.setItem('sop_auth_token', `sess_${Date.now().toString(36)}`);
    this.resetSession();

    if (this.auditLogger) {
      this.auditLogger.log("USER_LOGIN", user.email, `User ${user.name} logged in (${user.role})`);
    }

    if (this.onUserChange) this.onUserChange(user);
    return { success: true, user: user };
  }

  logout() {
    if (this.auditLogger && this.currentUser) {
      this.auditLogger.log("USER_LOGOUT", this.currentUser.email, `User ${this.currentUser.name} signed out`);
    }
    localStorage.removeItem('sop_user_id');
    localStorage.removeItem('sop_auth_token');
    this.currentUser = null;
    if (this.onUserChange) this.onUserChange(null);
  }

  setUser(userId) {
    const user = USERS.find(u => u.id === userId);
    if (user) {
      this.currentUser = user;
      localStorage.setItem('sop_user_id', user.id);
      this.resetSession();
      if (this.auditLogger) {
        this.auditLogger.log("ROLE_SWITCH", user.role, `Switched active user to ${user.name} (${user.role})`);
      }
      if (this.onUserChange) this.onUserChange(user);
    }
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getInitials(name) {
    if (!name) return "U";
    const parts = name.split(" ");
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  // Section 11.2 Permission Matrix
  canCreateProject() {
    return this.currentUser && this.currentUser.role !== "Administrator";
  }

  canUploadSOP() {
    return this.currentUser && this.currentUser.role !== "Administrator";
  }

  canEditWorkflow() {
    return this.currentUser !== null;
  }

  canResolveAmbiguities() {
    return this.currentUser && (this.currentUser.role === "Reviewer / Approver" || this.currentUser.role === "Administrator");
  }

  canApproveWorkflow() {
    return this.currentUser && this.currentUser.role === "Reviewer / Approver";
  }

  canManageAdmin() {
    return this.currentUser && this.currentUser.role === "Administrator";
  }

  canExport() {
    return this.currentUser !== null;
  }
}
