import { MinutesOfMeeting, ActionItem, Attendee } from '../types/meeting';

export function sanitizeField(val: unknown, fallback: string = 'Not specified'): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed.toLowerCase() === 'n/a' || trimmed.toLowerCase() === 'none' || trimmed.toLowerCase() === 'unknown') {
      return fallback;
    }
    return trimmed;
  }
  return fallback;
}

export function normalizeActionItems(items: unknown[]): ActionItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item, idx) => {
    const raw = (item && typeof item === 'object') ? (item as Record<string, unknown>) : {};
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `act-${idx + 1}-${Date.now().toString(36)}`,
      task: sanitizeField(raw.task || raw.action || raw.title, 'Task description not specified'),
      responsiblePerson: sanitizeField(raw.responsiblePerson || raw.owner || raw.assignee, 'Not specified'),
      deadline: sanitizeField(raw.deadline || raw.dueDate || raw.due, 'Not specified'),
      status: (raw.status === 'Completed' || raw.status === 'In Progress') ? raw.status : 'Pending',
    };
  });
}

export function normalizeAttendees(attendees: unknown[]): Attendee[] {
  if (!Array.isArray(attendees)) return [];
  return attendees
    .map((att) => {
      if (typeof att === 'string') {
        const trimmed = att.trim();
        if (!trimmed || trimmed.toLowerCase() === 'none' || trimmed.toLowerCase() === 'not specified') return null;
        return {
          name: trimmed,
          isVerified: true,
        };
      }
      if (att && typeof att === 'object') {
        const raw = att as Record<string, unknown>;
        const name = sanitizeField(raw.name, '');
        if (!name) return null;
        return {
          name,
          role: typeof raw.role === 'string' && raw.role.trim() ? raw.role.trim() : undefined,
          organization: typeof raw.organization === 'string' && raw.organization.trim() ? raw.organization.trim() : undefined,
          isVerified: raw.isVerified !== false,
        };
      }
      return null;
    })
    .filter((a): a is Attendee => a !== null);
}

export function formatMomAsEmail(mom: MinutesOfMeeting): string {
  const lines: string[] = [];

  lines.push('=====================================================');
  lines.push(`INGRAIN ARCHITECTS - MINUTES OF MEETING`);
  lines.push('=====================================================');
  lines.push(`Meeting Title : ${mom.meetingTitle || 'Architectural Coordination Meeting'}`);
  lines.push(`Date & Time   : ${mom.date || 'Not specified'}`);
  lines.push(`Duration      : ${mom.duration || 'Not specified'}`);
  lines.push(`Language      : ${mom.detectedLanguage || 'English'} (Output: ${mom.outputLanguage || 'English'})`);
  lines.push('-----------------------------------------------------');

  lines.push('\n[1. ATTENDEES (Verified)]');
  if (mom.attendees && mom.attendees.length > 0) {
    mom.attendees.forEach((a, idx) => {
      const details = [a.role, a.organization].filter(Boolean).join(', ');
      lines.push(`${idx + 1}. ${a.name}${details ? ` (${details})` : ''}`);
    });
  } else {
    lines.push('Attendees: Not specified in recording');
  }

  lines.push('\n[2. EXECUTIVE SUMMARY]');
  lines.push(mom.executiveSummary || 'Summary not available.');

  lines.push('\n[3. AGENDA / TOPICS DISCUSSED]');
  if (mom.agendaTopics && mom.agendaTopics.length > 0) {
    mom.agendaTopics.forEach((topic, idx) => {
      lines.push(`* ${idx + 1}. ${topic}`);
    });
  } else {
    lines.push('* General project & design coordination');
  }

  lines.push('\n[4. KEY DISCUSSION POINTS]');
  if (mom.keyDiscussionPoints && mom.keyDiscussionPoints.length > 0) {
    mom.keyDiscussionPoints.forEach((group) => {
      lines.push(`\n# ${group.topic}:`);
      if (Array.isArray(group.points) && group.points.length > 0) {
        group.points.forEach((p) => lines.push(`  - ${p}`));
      } else {
        lines.push('  - Discussion recorded.');
      }
    });
  } else {
    lines.push('None specified.');
  }

  lines.push('\n[5. DECISIONS TAKEN]');
  if (mom.decisionsTaken && mom.decisionsTaken.length > 0) {
    mom.decisionsTaken.forEach((dec, idx) => {
      lines.push(`[D${idx + 1}] ${dec}`);
    });
  } else {
    lines.push('No formal binding decisions finalized during this discussion.');
  }

  lines.push('\n[6. ACTION ITEMS TABLE]');
  lines.push('+----+------------------------------------------+---------------------+-------------------+');
  lines.push('| No | Task Description                         | Responsible Person  | Deadline          |');
  lines.push('+----+------------------------------------------+---------------------+-------------------+');
  if (mom.actionItems && mom.actionItems.length > 0) {
    mom.actionItems.forEach((item, idx) => {
      const no = String(idx + 1).padEnd(2);
      const task = item.task.length > 40 ? item.task.substring(0, 37) + '...' : item.task.padEnd(40);
      const person = item.responsiblePerson.length > 19 ? item.responsiblePerson.substring(0, 16) + '...' : item.responsiblePerson.padEnd(19);
      const deadline = item.deadline.length > 17 ? item.deadline.substring(0, 14) + '...' : item.deadline.padEnd(17);
      lines.push(`| ${no} | ${task} | ${person} | ${deadline} |`);
    });
  } else {
    lines.push('| -- | No explicit action items recorded        | Not specified       | Not specified     |');
  }
  lines.push('+----+------------------------------------------+---------------------+-------------------+');

  lines.push('\n[7. PENDING POINTS / OPEN QUESTIONS]');
  if (mom.pendingPoints && mom.pendingPoints.length > 0) {
    mom.pendingPoints.forEach((p, idx) => lines.push(`${idx + 1}. ${p}`));
  } else {
    lines.push('None pending.');
  }

  lines.push('\n[8. NEXT MEETING / FOLLOW-UP]');
  lines.push(mom.nextMeeting || 'Not scheduled / Not specified');

  lines.push('\n=====================================================');
  lines.push('Prepared automatically by INGRAIN MEET AI');
  lines.push('Ingrain Architects • ingrain.mumbai@gmail.com');
  lines.push('=====================================================');

  return lines.join('\n');
}

export function formatMomAsMarkdown(mom: MinutesOfMeeting): string {
  const parts: string[] = [];

  parts.push(`# INGRAIN ARCHITECTS`);
  parts.push(`## Minutes of Meeting (MOM): ${mom.meetingTitle || 'Architectural Coordination'}\n`);
  parts.push(`- **Date:** ${mom.date || 'Not specified'}`);
  parts.push(`- **Duration:** ${mom.duration || 'Not specified'}`);
  parts.push(`- **Detected Spoken Language:** ${mom.detectedLanguage || 'English'}`);
  parts.push(`- **Document Language:** ${mom.outputLanguage || 'English'}\n`);

  parts.push(`### Attendees (Verified Only)`);
  if (mom.attendees && mom.attendees.length > 0) {
    mom.attendees.forEach((a) => {
      const details = [a.role, a.organization].filter(Boolean).join(', ');
      parts.push(`- **${a.name}**${details ? ` (${details})` : ''}`);
    });
  } else {
    parts.push(`_Not specified in recording_`);
  }
  parts.push('');

  parts.push(`### Executive Summary`);
  parts.push(mom.executiveSummary || '_Summary not available._');
  parts.push('');

  parts.push(`### Agenda / Discussion Topics`);
  if (mom.agendaTopics && mom.agendaTopics.length > 0) {
    mom.agendaTopics.forEach((t) => parts.push(`1. ${t}`));
  } else {
    parts.push(`- General project coordination`);
  }
  parts.push('');

  parts.push(`### Key Discussion Points`);
  if (mom.keyDiscussionPoints && mom.keyDiscussionPoints.length > 0) {
    mom.keyDiscussionPoints.forEach((group) => {
      parts.push(`#### ${group.topic}`);
      if (Array.isArray(group.points) && group.points.length > 0) {
        group.points.forEach((p) => parts.push(`- ${p}`));
      }
    });
  } else {
    parts.push(`_No specific discussion points recorded._`);
  }
  parts.push('');

  parts.push(`### Decisions Taken`);
  if (mom.decisionsTaken && mom.decisionsTaken.length > 0) {
    mom.decisionsTaken.forEach((d, i) => parts.push(`${i + 1}. **${d}**`));
  } else {
    parts.push(`_No formal decisions finalized during this discussion._`);
  }
  parts.push('');

  parts.push(`### Action Items`);
  parts.push(`| Task | Responsible Person | Deadline | Status |`);
  parts.push(`| :--- | :----------------- | :------- | :----- |`);
  if (mom.actionItems && mom.actionItems.length > 0) {
    mom.actionItems.forEach((item) => {
      parts.push(`| ${item.task.replace(/\|/g, '-')} | ${item.responsiblePerson} | ${item.deadline} | ${item.status} |`);
    });
  } else {
    parts.push(`| No action items recorded | Not specified | Not specified | - |`);
  }
  parts.push('');

  parts.push(`### Pending Points / Open Issues`);
  if (mom.pendingPoints && mom.pendingPoints.length > 0) {
    mom.pendingPoints.forEach((p) => parts.push(`- ${p}`));
  } else {
    parts.push(`_None pending._`);
  }
  parts.push('');

  parts.push(`### Next Meeting / Follow-Up`);
  parts.push(mom.nextMeeting || 'Not scheduled / Not specified');
  parts.push('');
  parts.push(`---`);
  parts.push(`*Generated by INGRAIN MEET AI for Ingrain Architects*`);

  return parts.join('\n');
}

export function parseMomJson(rawJsonText: string, fallbackTitle = 'Architectural Meeting'): MinutesOfMeeting {
  // Strip Markdown code fencing if present
  let clean = rawJsonText.trim();
  if (clean.startsWith('```json')) {
    clean = clean.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (clean.startsWith('```')) {
    clean = clean.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  try {
    const parsed = JSON.parse(clean);
    return {
      meetingTitle: sanitizeField(parsed.meetingTitle || parsed.title, fallbackTitle),
      date: sanitizeField(parsed.date, new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })),
      duration: sanitizeField(parsed.duration, 'Not specified'),
      detectedLanguage: sanitizeField(parsed.detectedLanguage || parsed.language, 'English'),
      outputLanguage: sanitizeField(parsed.outputLanguage, 'English'),
      attendees: normalizeAttendees(parsed.attendees),
      agendaTopics: Array.isArray(parsed.agendaTopics) ? parsed.agendaTopics.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
      keyDiscussionPoints: Array.isArray(parsed.keyDiscussionPoints)
        ? parsed.keyDiscussionPoints.map((item: any) => ({
            topic: sanitizeField(item?.topic, 'General Discussion'),
            points: Array.isArray(item?.points) ? item.points.map((p: unknown) => String(p).trim()).filter(Boolean) : [],
          }))
        : [],
      decisionsTaken: Array.isArray(parsed.decisionsTaken) ? parsed.decisionsTaken.map((d: unknown) => String(d).trim()).filter(Boolean) : [],
      actionItems: normalizeActionItems(parsed.actionItems),
      pendingPoints: Array.isArray(parsed.pendingPoints) ? parsed.pendingPoints.map((p: unknown) => String(p).trim()).filter(Boolean) : [],
      nextMeeting: sanitizeField(parsed.nextMeeting, 'Not scheduled / Not specified'),
      executiveSummary: sanitizeField(parsed.executiveSummary, 'Discussion summary not provided.'),
    };
  } catch (err) {
    // If JSON parsing fails, construct a safe structured MOM containing the text
    return {
      meetingTitle: fallbackTitle,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
      duration: 'Not specified',
      detectedLanguage: 'English',
      outputLanguage: 'English',
      attendees: [],
      agendaTopics: ['Meeting Review'],
      keyDiscussionPoints: [
        {
          topic: 'Transcript Analysis',
          points: [clean.slice(0, 300) + '...'],
        },
      ],
      decisionsTaken: [],
      actionItems: [],
      pendingPoints: [],
      nextMeeting: 'Not scheduled / Not specified',
      executiveSummary: clean.slice(0, 500),
    };
  }
}
