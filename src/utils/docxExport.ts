import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  HeadingLevel,
  WidthType,
  BorderStyle,
  AlignmentType,
} from 'docx';
import { MinutesOfMeeting } from '../types/meeting';

export async function generateDocxBuffer(mom: MinutesOfMeeting): Promise<Buffer> {
  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: 600, type: WidthType.DXA },
          shading: { fill: '1E293B' },
          children: [
            new Paragraph({
              children: [new TextRun({ text: '#', bold: true, color: 'FFFFFF', size: 20 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 4400, type: WidthType.DXA },
          shading: { fill: '1E293B' },
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'Task Description', bold: true, color: 'FFFFFF', size: 20 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 2400, type: WidthType.DXA },
          shading: { fill: '1E293B' },
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'Responsible Person', bold: true, color: 'FFFFFF', size: 20 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 2000, type: WidthType.DXA },
          shading: { fill: '1E293B' },
          children: [
            new Paragraph({
              children: [new TextRun({ text: 'Deadline', bold: true, color: 'FFFFFF', size: 20 })],
            }),
          ],
        }),
      ],
    }),
  ];

  if (mom.actionItems && mom.actionItems.length > 0) {
    mom.actionItems.forEach((item, idx) => {
      const bgColor = idx % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
      tableRows.push(
        new TableRow({
          children: [
            new TableCell({
              shading: { fill: bgColor },
              children: [new Paragraph({ children: [new TextRun({ text: String(idx + 1), size: 19 })] })],
            }),
            new TableCell({
              shading: { fill: bgColor },
              children: [new Paragraph({ children: [new TextRun({ text: item.task, size: 19 })] })],
            }),
            new TableCell({
              shading: { fill: bgColor },
              children: [new Paragraph({ children: [new TextRun({ text: item.responsiblePerson, bold: true, size: 19 })] })],
            }),
            new TableCell({
              shading: { fill: bgColor },
              children: [new Paragraph({ children: [new TextRun({ text: item.deadline, size: 19 })] })],
            }),
          ],
        })
      );
    });
  } else {
    tableRows.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 4,
            shading: { fill: 'F8FAFC' },
            children: [
              new Paragraph({
                children: [new TextRun({ text: 'No action items specified during the meeting.', italics: true, size: 19 })],
              }),
            ],
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          // Header Brand
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              new TextRun({
                text: 'INGRAIN ARCHITECTS',
                bold: true,
                size: 32,
                color: '0F172A',
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Architecture • Interior Design • Urban Planning | Mumbai',
                size: 18,
                color: '64748B',
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'Contact: ingrain.mumbai@gmail.com | INGRAIN MEET AI',
                size: 16,
                color: '94A3B8',
                font: 'Arial',
              }),
            ],
          }),

          // Title
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 120 },
            children: [
              new TextRun({
                text: `Minutes of Meeting: ${mom.meetingTitle || 'Architectural Review'}`,
                bold: true,
                size: 26,
                color: '1E293B',
              }),
            ],
          }),

          // Metadata row
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: 'Date: ', bold: true, size: 20 }),
              new TextRun({ text: `${mom.date || 'Not specified'}   |   `, size: 20 }),
              new TextRun({ text: 'Duration: ', bold: true, size: 20 }),
              new TextRun({ text: `${mom.duration || 'Not specified'}   |   `, size: 20 }),
              new TextRun({ text: 'Spoken Language: ', bold: true, size: 20 }),
              new TextRun({ text: `${mom.detectedLanguage || 'English'} (${mom.outputLanguage || 'English'})`, size: 20 }),
            ],
          }),

          // Attendees
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [new TextRun({ text: '1. Attendees (Verified)', bold: true, size: 22, color: '0F172A' })],
          }),
          ...(mom.attendees && mom.attendees.length > 0
            ? mom.attendees.map(
                (a, i) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [
                      new TextRun({ text: `${a.name}`, bold: true, size: 20 }),
                      new TextRun({
                        text: [a.role, a.organization].filter(Boolean).length
                          ? ` - ${[a.role, a.organization].filter(Boolean).join(', ')}`
                          : '',
                        size: 20,
                        color: '475569',
                      }),
                    ],
                  })
              )
            : [
                new Paragraph({
                  children: [new TextRun({ text: 'Not specified in recording', italics: true, size: 20 })],
                }),
              ]),

          // Executive Summary
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: '2. Executive Summary', bold: true, size: 22, color: '0F172A' })],
          }),
          new Paragraph({
            spacing: { after: 150 },
            children: [new TextRun({ text: mom.executiveSummary || 'Summary not provided.', size: 20 })],
          }),

          // Agenda Topics
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: '3. Agenda & Topics Discussed', bold: true, size: 22, color: '0F172A' })],
          }),
          ...(mom.agendaTopics && mom.agendaTopics.length > 0
            ? mom.agendaTopics.map(
                (topic) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [new TextRun({ text: topic, size: 20 })],
                  })
              )
            : [new Paragraph({ children: [new TextRun({ text: 'Project coordination & review', size: 20 })] })]),

          // Key Discussion Points
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: '4. Key Discussion Points', bold: true, size: 22, color: '0F172A' })],
          }),
          ...(mom.keyDiscussionPoints && mom.keyDiscussionPoints.length > 0
            ? mom.keyDiscussionPoints.flatMap((grp) => [
                new Paragraph({
                  spacing: { before: 100, after: 40 },
                  children: [new TextRun({ text: grp.topic, bold: true, size: 20, color: '334155' })],
                }),
                ...(grp.points || []).map(
                  (pt) =>
                    new Paragraph({
                      bullet: { level: 0 },
                      children: [new TextRun({ text: pt, size: 20 })],
                    })
                ),
              ])
            : [new Paragraph({ children: [new TextRun({ text: 'None specified.', size: 20 })] })]),

          // Decisions Taken
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: '5. Decisions Taken', bold: true, size: 22, color: '0F172A' })],
          }),
          ...(mom.decisionsTaken && mom.decisionsTaken.length > 0
            ? mom.decisionsTaken.map(
                (dec, i) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [
                      new TextRun({ text: `[Decision ${i + 1}] `, bold: true, size: 20, color: '0284C7' }),
                      new TextRun({ text: dec, size: 20 }),
                    ],
                  })
              )
            : [
                new Paragraph({
                  children: [
                    new TextRun({ text: 'No formal binding decisions finalized during this discussion.', italics: true, size: 20 }),
                  ],
                }),
              ]),

          // Action Items Table
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 120 },
            children: [new TextRun({ text: '6. Action Items (Table Format)', bold: true, size: 22, color: '0F172A' })],
          }),
          new Table({
            rows: tableRows,
            width: { size: 9400, type: WidthType.DXA },
          }),

          // Pending Points
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 80 },
            children: [new TextRun({ text: '7. Pending Points / Open Issues', bold: true, size: 22, color: '0F172A' })],
          }),
          ...(mom.pendingPoints && mom.pendingPoints.length > 0
            ? mom.pendingPoints.map(
                (p) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [new TextRun({ text: p, size: 20 })],
                  })
              )
            : [new Paragraph({ children: [new TextRun({ text: 'None pending.', size: 20 })] })]),

          // Next Meeting
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: '8. Next Meeting / Follow-Up', bold: true, size: 22, color: '0F172A' })],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun({ text: mom.nextMeeting || 'Not scheduled / Not specified', size: 20 })],
          }),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
