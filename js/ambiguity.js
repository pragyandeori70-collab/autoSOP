/**
 * Ambiguity Detection & Resolution Engine (FR-11, UC-02, Section 6.5)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

export class AmbiguityResolver {
  constructor() {
    this.ambiguities = [];
  }

  setAmbiguities(items) {
    this.ambiguities = items.map(item => ({
      ...item,
      state: item.state || "open", // "open", "resolved", "rejected", "kept"
      resolutionNote: item.resolutionNote || null,
      resolvedBy: item.resolvedBy || null,
      resolvedAt: item.resolvedAt || null
    }));
  }

  getOpenAmbiguities() {
    return this.ambiguities.filter(a => a.state === "open");
  }

  resolve(ambiguityId, action, details = {}, user) {
    const amb = this.ambiguities.find(a => (a.sentence_id === ambiguityId || a.id === ambiguityId));
    if (!amb) return null;

    amb.state = action; // 'resolved', 'rejected', 'kept'
    amb.resolutionNote = details.note || `Action: ${action}`;
    amb.resolvedBy = user ? user.name : "Reviewer";
    amb.resolvedAt = new Date().toLocaleString();

    return amb;
  }
}
