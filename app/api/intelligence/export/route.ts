import { NextResponse } from 'next/server';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ExportRequestSchema = z.object({
  format: z.enum(['pdf', 'docx', 'pptx']),
  title: z.string().trim().min(1).max(160),
  artifactType: z.enum(['document', 'presentation', 'code']).default('document'),
  markdownContent: z.string().max(100_000).default(''),
  payload: z
    .object({
      slides: z
        .array(
          z.object({
            title: z.string(),
            bullets: z.array(z.string()).default([]),
            speakerNotes: z.string().optional(),
          })
        )
        .optional(),
      sections: z
        .array(
          z.object({
            heading: z.string(),
            body: z.string(),
          })
        )
        .optional(),
    })
    .optional(),
});

function safeFilename(title: string, ext: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'zevra-export'}.${ext}`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = ExportRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid export request.' }, { status: 400 });
  }

  const { format, title, markdownContent, payload } = parsed.data;

  if (format === 'pptx') {
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    pptx.title = title;

    const titleSlide = pptx.addSlide();
    titleSlide.background = { color: '080C18' };
    titleSlide.addText('ZEVRA INTELLIGENCE', {
      x: 0.7,
      y: 1.2,
      w: 8.6,
      fontSize: 12,
      bold: true,
      color: 'F3D69B',
    });
    titleSlide.addText(title, {
      x: 0.7,
      y: 1.8,
      w: 8.6,
      h: 2.0,
      fontSize: 30,
      bold: true,
      color: 'F8FAFC',
    });

    const slides =
      payload?.slides && payload.slides.length > 0
        ? payload.slides
        : markdownContent
            .split(/\n#{1,3}\s+/)
            .filter(Boolean)
            .slice(0, 12)
            .map((chunk, i) => {
              const lines = chunk.split('\n').filter((l) => l.trim());
              return {
                title: lines[0]?.replace(/^#+\s*/, '') || `Slide ${i + 1}`,
                bullets: lines.slice(1, 6).map((l) => l.replace(/^[-*•\d.]+\s*/, '')),
                speakerNotes: undefined,
              };
            });

    for (const s of slides) {
      const slide = pptx.addSlide();
      slide.background = { color: '0B1020' };
      slide.addText(s.title, {
        x: 0.65,
        y: 0.5,
        w: 8.7,
        h: 0.7,
        fontSize: 22,
        bold: true,
        color: 'F3D69B',
      });
      if (s.bullets.length > 0) {
        slide.addText(
          s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
          {
            x: 0.7,
            y: 1.4,
            w: 8.6,
            h: 3.6,
            fontSize: 15,
            color: 'E2E8F0',
            valign: 'top',
          }
        );
      }
      if (s.speakerNotes) {
        slide.addNotes(s.speakerNotes);
      }
    }

    const out = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
    return new Response(new Uint8Array(out), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeFilename(title, 'pptx')}"`,
      },
    });
  }

  if (format === 'docx') {
    const paragraphs: Paragraph[] = [
      new Paragraph({
        text: title,
        heading: HeadingLevel.TITLE,
      }),
    ];

    if (payload?.sections && payload.sections.length > 0) {
      for (const sec of payload.sections) {
        paragraphs.push(
          new Paragraph({ text: sec.heading, heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ children: [new TextRun(sec.body)] })
        );
      }
    } else {
      for (const line of markdownContent.split('\n')) {
        if (line.startsWith('## ')) {
          paragraphs.push(
            new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2 })
          );
        } else if (line.trim()) {
          paragraphs.push(new Paragraph({ children: [new TextRun(line)] }));
        }
      }
    }

    const doc = new Document({
      sections: [{ children: paragraphs }],
    });
    const buffer = await Packer.toBuffer(doc);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${safeFilename(title, 'docx')}"`,
      },
    });
  }

  // PDF Export via jsPDF
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(title, 44, 52, { maxWidth: 505 });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  const bodyText =
    payload?.slides && payload.slides.length > 0
      ? payload.slides
          .map(
            (s, i) =>
              `Slide ${i + 1}: ${s.title}\n${s.bullets.map((b) => `• ${b}`).join('\n')}`
          )
          .join('\n\n')
      : markdownContent;

  const lines = pdf.splitTextToSize(bodyText || title, 505) as string[];
  let y = 84;
  for (const line of lines) {
    if (y > 785) {
      pdf.addPage();
      y = 48;
    }
    pdf.text(line, 44, y);
    y += 15;
  }

  const arrayBuffer = pdf.output('arraybuffer');
  return new Response(arrayBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFilename(title, 'pdf')}"`,
    },
  });
}
