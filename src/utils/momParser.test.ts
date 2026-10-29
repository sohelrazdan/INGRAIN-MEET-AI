import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeField,
  normalizeActionItems,
  normalizeAttendees,
  parseMomJson,
  formatMomAsEmail,
  formatMomAsMarkdown,
} from './momParser';
import { MinutesOfMeeting } from '../types/meeting';

test('sanitizeField returns fallback for empty, unknown or n/a values', () => {
  assert.equal(sanitizeField(''), 'Not specified');
  assert.equal(sanitizeField('   '), 'Not specified');
  assert.equal(sanitizeField('n/a'), 'Not specified');
  assert.equal(sanitizeField('none'), 'Not specified');
  assert.equal(sanitizeField('unknown'), 'Not specified');
  assert.equal(sanitizeField('Bandra Villa Project'), 'Bandra Villa Project');
});

test('normalizeActionItems ensures missing assignee or deadline is "Not specified"', () => {
  const raw = [
    { task: 'Submit municipal MEP drawings to BMC', responsiblePerson: 'Amit Patil', deadline: 'Friday 4 PM' },
    { task: 'Review Italian marble quotation' }, // missing person and deadline
  ];

  const normalized = normalizeActionItems(raw);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].responsiblePerson, 'Amit Patil');
  assert.equal(normalized[0].deadline, 'Friday 4 PM');

  // Must strictly adhere to: Never invent action owners or deadlines. Use "Not specified"
  assert.equal(normalized[1].responsiblePerson, 'Not specified');
  assert.equal(normalized[1].deadline, 'Not specified');
  assert.equal(normalized[1].status, 'Pending');
});

test('normalizeAttendees correctly validates verified attendees', () => {
  const raw = [
    'Rahul Mehta (Lead Architect)',
    { name: 'Sunil Deshmukh', role: 'Structural Consultant', organization: 'Deshmukh Associates' },
    { name: '', role: 'Draftsman' },
    'none',
  ];

  const attendees = normalizeAttendees(raw);
  assert.equal(attendees.length, 2);
  assert.equal(attendees[0].name, 'Rahul Mehta (Lead Architect)');
  assert.equal(attendees[1].name, 'Sunil Deshmukh');
  assert.equal(attendees[1].organization, 'Deshmukh Associates');
});

test('parseMomJson handles JSON wrapped in markdown fences and formats properly', () => {
  const jsonWithFences = `\`\`\`json
{
  "meetingTitle": "Ingrain Architects - Worli High-Rise Elevation Review",
  "date": "28 Oct 2026",
  "duration": "45 mins",
  "detectedLanguage": "Hinglish (Hindi + English)",
  "outputLanguage": "English",
  "attendees": [
    { "name": "Ar. Sneha Roy", "role": "Principal Architect" },
    { "name": "Mr. Vikram Shah", "role": "Client Representative" }
  ],
  "agendaTopics": ["Facade Louver Specification", "Double Glazed Unit (DGU) Selection"],
  "decisionsTaken": ["Approved 8mm+12A+8mm DGU glass with low-E coating"],
  "actionItems": [
    { "task": "Send revised 3D render with bronze anodized finish", "responsiblePerson": "Sneha", "deadline": "30 Oct 2026" }
  ],
  "pendingPoints": ["Structural load clearance from wind-tunnel analyst"],
  "nextMeeting": "04 Nov 2026 at 11:00 AM",
  "executiveSummary": "Discussion focused on facade wind load specs and glass solar heat gain coefficient for Worli tower."
}
\`\`\``;

  const mom = parseMomJson(jsonWithFences);
  assert.equal(mom.meetingTitle, 'Ingrain Architects - Worli High-Rise Elevation Review');
  assert.equal(mom.attendees.length, 2);
  assert.equal(mom.decisionsTaken[0], 'Approved 8mm+12A+8mm DGU glass with low-E coating');
  assert.equal(mom.actionItems.length, 1);
  assert.equal(mom.actionItems[0].task, 'Send revised 3D render with bronze anodized finish');
});

test('formatMomAsEmail and formatMomAsMarkdown contain required sections and branding', () => {
  const mockMom: MinutesOfMeeting = {
    meetingTitle: 'Nariman Point Penthouse Site Coordination',
    date: '28 Oct 2026',
    duration: '35 mins',
    detectedLanguage: 'Marathi + English',
    outputLanguage: 'English',
    attendees: [{ name: 'Ar. Tanvi Joshi', role: 'Architect', isVerified: true }],
    agendaTopics: ['Plumbing Shaft Relocation'],
    keyDiscussionPoints: [
      { topic: 'Plumbing Shaft', points: ['Shifted 400mm west to avoid bedroom column'] }
    ],
    decisionsTaken: ['Shaft shift approved by client'],
    actionItems: [
      { id: '1', task: 'Revise plumbing schematic', responsiblePerson: 'Tanvi', deadline: 'Tomorrow', status: 'Pending' }
    ],
    pendingPoints: ['Fire department clearance letter'],
    nextMeeting: 'Next Monday 10:00 AM',
    executiveSummary: 'Reviewed plumbing shafts and agreed to offset alignment.'
  };

  const emailText = formatMomAsEmail(mockMom);
  assert.match(emailText, /INGRAIN ARCHITECTS - MINUTES OF MEETING/);
  assert.match(emailText, /\[1\. ATTENDEES \(Verified\)\]/);
  assert.match(emailText, /\[6\. ACTION ITEMS TABLE\]/);
  assert.match(emailText, /Revise plumbing schematic/);
  assert.match(emailText, /ingrain\.mumbai@gmail\.com/);

  const mdText = formatMomAsMarkdown(mockMom);
  assert.match(mdText, /# INGRAIN ARCHITECTS/);
  assert.match(mdText, /\| Task \| Responsible Person \| Deadline \| Status \|/);
  assert.match(mdText, /Tanvi Joshi/);
});
