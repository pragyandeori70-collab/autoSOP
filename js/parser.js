/**
 * NLP & Rule-Based Extraction Engine
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to Section 6.2 (Picking information out of the SOP) and FR-04, FR-05, FR-06
 */

export class SOPParser {
  constructor() {
    this.knownRoles = [
      "Procurement Officer", "Finance Manager", "Department Head",
      "Dean of Administration", "IT Coordinator", "System Administrator",
      "IT Director", "IT Support Team", "Employee", "Student",
      "Supervisor", "Academic Dean", "QA Engineer", "Release Manager",
      "Security Officer", "Auditor", "Requester", "Clerk", "Manager"
    ];

    this.vagueKeywords = [
      "soon", "as needed", "appropriate", "timely", "timely manner",
      "promptly", "as applicable", "reasonable time", "roughly", "whenever possible"
    ];

    this.actionVerbs = [
      "prepares", "submits", "verifies", "approves", "authorizes",
      "rejects", "places", "dispatches", "creates", "configures",
      "delivers", "reviews", "returns", "checks", "notifies", "initiates",
      "executes", "generates", "validates", "updates"
    ];
  }

  /**
   * Split raw text into sentences and compute character offsets (FR-04)
   */
  segmentSentences(rawText) {
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const sentences = [];
    let currentOffset = 0;
    let seq = 1;

    for (const line of lines) {
      // Handle numbered items like "1. ", "Step 2: "
      let cleanText = line.replace(/^(\d+[\.\)]\s*|Step\s*\d+[:\.]\s*)/i, '').trim();
      if (!cleanText) continue;

      // Check if line contains multiple sentences (split by dot followed by space and capital letter)
      const subParts = cleanText.split(/(?<=\.)\s+(?=[A-Z])/);
      for (const part of subParts) {
        const text = part.trim();
        if (text.length < 3) continue;

        const charStart = rawText.indexOf(text, currentOffset);
        const start = charStart !== -1 ? charStart : currentOffset;
        const end = start + text.length;
        currentOffset = end;

        sentences.push({
          id: `s_${seq}`,
          seq: seq++,
          text: text,
          start: start,
          end: end
        });
      }
    }

    return sentences;
  }

  /**
   * Extract roles, actions, conditions, and rules from segmented sentences (FR-05, FR-06)
   */
  extractInformation(sentences) {
    const extractedItems = [];
    const ambiguities = [];

    sentences.forEach((s) => {
      const text = s.text;
      const lower = text.toLowerCase();

      // 1. Detect Vague Words & Ambiguities (FR-11, Section 6.5)
      const matchedVague = this.vagueKeywords.filter(v => lower.includes(v));
      if (matchedVague.length > 0) {
        ambiguities.push({
          sentence_id: s.id,
          seq: s.seq,
          text: text,
          reason: `Contains vague phrasing ('${matchedVague.join("', '")}'). Lacks measurable bounds or concrete deadlines.`,
          rule_code: "V-10",
          level: "Warning",
          confidence: 0.55
        });
      }

      // 2. Extract Responsible Role (FR-05.2)
      let detectedRole = null;
      for (const role of this.knownRoles) {
        const regex = new RegExp(`\\b${role}\\b`, 'i');
        if (regex.test(text)) {
          detectedRole = role;
          break;
        }
      }

      // Fallback regex for capitalized noun phrases before action verb: "The [Role] prepares..."
      if (!detectedRole) {
        const roleMatch = text.match(/^(?:the\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:prepares|submits|checks|reviews|approves|places|issues)/i);
        if (roleMatch && roleMatch[1] && !["After", "If", "Once", "When", "Then"].includes(roleMatch[1])) {
          detectedRole = roleMatch[1].trim();
        }
      }

      // 3. Extract Conditions & Decision Rules (FR-06)
      const isConditional = /\b(if|whether|in case|when|unless|otherwise)\b/i.test(text);
      const isApproval = /\b(approv|authoriz|reject|clearance|sign-off)\b/i.test(text);

      if (isConditional) {
        // Extract condition expression
        let conditionExpr = text;
        const ifMatch = text.match(/if\s+(.*?)(?:,|\s+then|\s+the)/i);
        if (ifMatch && ifMatch[1]) {
          conditionExpr = ifMatch[1].trim();
        }

        // Check for threshold patterns (e.g., "above Rs. 50,000", "exceeds 100", "> 50000")
        const thresholdMatch = text.match(/(above|exceeds|greater than|more than|at least|below|less than)\s+(?:Rs\.?|INR|\$)?\s*([\d,]+)/i);
        let structuredCond = conditionExpr;
        if (thresholdMatch) {
          const operator = /above|exceeds|greater/i.test(thresholdMatch[1]) ? ">" : "<=";
          const val = thresholdMatch[2].replace(/,/g, '');
          structuredCond = `amount ${operator} ${val}`;
        }

        extractedItems.push({
          id: `item_cond_${s.seq}`,
          type: "condition",
          text: conditionExpr,
          role: detectedRole,
          condition: structuredCond,
          sentence_id: s.id,
          confidence: 0.92,
          has_otherwise: /\botherwise\b/i.test(text)
        });

        // If the conditional sentence also contains approval roles on branches
        if (isApproval) {
          extractedItems.push({
            id: `item_appr_${s.seq}`,
            type: "approval",
            text: text,
            role: detectedRole,
            condition: structuredCond,
            sentence_id: s.id,
            confidence: 0.94
          });
        }
      } else {
        // Normal Activity
        extractedItems.push({
          id: `item_act_${s.seq}`,
          type: isApproval ? "approval" : "activity",
          text: text,
          role: detectedRole,
          condition: null,
          sentence_id: s.id,
          confidence: detectedRole ? 0.95 : 0.82
        });

        // Flag missing role warning (FR-10.6, V-08)
        if (!detectedRole && !matchedVague.length) {
          ambiguities.push({
            sentence_id: s.id,
            seq: s.seq,
            text: text,
            reason: `Activity statement does not specify an identifiable responsible role or actor.`,
            rule_code: "V-08",
            level: "Warning",
            confidence: 0.80
          });
        }
      }
    });

    return {
      sentences,
      extractedItems,
      ambiguities
    };
  }
}
