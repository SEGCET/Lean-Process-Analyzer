import { jsPDF } from 'jspdf';
import { ProcessStep, StepCategory } from '../types';

export const generateLeanReportPDF = (
  results: ProcessStep[],
  videoFileName: string | null
): jsPDF => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageHeight = 297;
  const pageWidth = 210;
  const margin = 15;
  const contentWidth = pageWidth - (margin * 2);

  // Helper metrics
  const totalSteps = results.length;
  const vaCount = results.filter(r => r.category === StepCategory.VALUE_ADDED).length;
  const iwCount = results.filter(r => r.category === StepCategory.INCIDENTAL_WASTE).length;
  const wCount = results.filter(r => r.category === StepCategory.WASTE).length;

  const vaPct = totalSteps > 0 ? Math.round((vaCount / totalSteps) * 100) : 0;
  const iwPct = totalSteps > 0 ? Math.round((iwCount / totalSteps) * 100) : 0;
  const wPct = totalSteps > 0 ? Math.round((wCount / totalSteps) * 100) : 0;

  // Track the current Y position for absolute layout positioning
  let y = 18;

  const drawHeaderAndFooter = (pageNum: number, totalPages: number) => {
    // Top primary accent line
    doc.setFillColor(30, 58, 138); // Navy
    doc.rect(0, 0, pageWidth, 4, 'F');
    
    // Header watermark text
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175); // gray-400
    doc.text('Lean Manufacturing Process Study Report', margin, 10);
    doc.text(new Date().toLocaleDateString(), pageWidth - margin, 10, { align: 'right' });
    
    // Bottom gray hairline
    doc.setDrawColor(229, 231, 235); // gray-200
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    
    // Footer metadata & page numbers
    doc.text('Powered by Lean Process Analyzer', margin, pageHeight - 8);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  };

  // --- PAGE 1: COVER & EXECUTIVE SUMMARY ---

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(30, 58, 138); // Navy
  doc.text('LEAN PROCESS STUDY REPORT', margin, y);
  y += 5;

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(1);
  doc.line(margin, y, margin + 45, y);
  y += 10;

  // Metadata block
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99); // gray-600
  doc.text(`Executed on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, margin, y);
  y += 5;
  doc.text(`Study File: ${videoFileName || 'Process Video File'}`, margin, y);
  y += 12;

  // Executive Summary Panel
  doc.setFillColor(249, 250, 251); // gray-50
  doc.setDrawColor(229, 231, 235); // gray-200
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 38, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 24, 39); // gray-900
  doc.text('EXECUTIVE STUDY SUMMARY', margin + 6, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(55, 65, 81); // gray-700
  const summaryText = 'This process analysis study was performed using the artificial intelligence vision engine. The motion timeline was analyzed second-by-second, classifying individual task gestures to highlight manufacturing bottlenecks, idle wait states, unneeded motion, and non-value added gestures based on Lean industrial engineering standards.';
  const splitSummary = doc.splitTextToSize(summaryText, contentWidth - 12);
  doc.text(splitSummary, margin + 6, y + 14);
  y += 45;

  // KPI Metric Cards Row
  const cardW = (contentWidth - 6) / 3;
  const drawKpiCard = (xPos: number, title: string, count: number, pct: number, r: number, g: number, b: number) => {
    // Background card (soft shade)
    doc.setFillColor(r + 230 > 255 ? 255 : r + 230, g + 230 > 255 ? 255 : g + 230, b + 230 > 255 ? 255 : b + 230);
    doc.roundedRect(xPos, y, cardW, 30, 2, 2, 'F');

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(r, g, b);
    doc.text(title.toUpperCase(), xPos + 5, y + 7);

    // Dynamic Counts
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(`${count}`, xPos + 5, y + 17);

    // Percentage Pill
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`(${pct}%)`, xPos + cardW - 16, y + 17);

    // Small label
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128); // gray-500
    doc.text(title === 'Value-Added' ? 'Core Productive Time' : title === 'Incidental Time' ? 'Necessary Waste' : 'Immediate Elimination', xPos + 5, y + 24);
  };

  drawKpiCard(margin, 'Value-Added', vaCount, vaPct, 21, 128, 61); // Green
  drawKpiCard(margin + cardW + 3, 'Incidental', iwCount, iwPct, 180, 83, 9); // Gold
  drawKpiCard(margin + cardW * 2 + 6, 'Pure Waste', wCount, wPct, 190, 24, 74); // Rose
  y += 38;

  // TIMWOODS Distribution
  const wasteSteps = results.filter(r => r.category === StepCategory.WASTE && r.wasteType && r.wasteType.toLowerCase() !== 'n/a');
  if (wasteSteps.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text('IDENTIFIED WASTE BY TIMWOODS CLASSIFICATION', margin, y);
    y += 6;

    // Group waste times with defensive fallback
    const wasteCounts: { [key: string]: number } = {};
    wasteSteps.forEach(s => {
      const type = (s.wasteType || 'Waste').trim();
      wasteCounts[type] = (wasteCounts[type] || 0) + 1;
    });

    doc.setFillColor(249, 250, 251);
    doc.roundedRect(margin, y, contentWidth, 24, 2, 2, 'F');

    let xBadge = margin + 5;
    Object.entries(wasteCounts).forEach(([wasteName, count]) => {
      // Don't draw badges beyond the valid content margins
      if (xBadge + 36 <= margin + contentWidth) {
        doc.setFillColor(254, 226, 226); // soft red
        doc.roundedRect(xBadge, y + 5, 36, 14, 1.5, 1.5, 'F');
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(153, 27, 27); // deep red
        doc.text(wasteName, xBadge + 3, y + 10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(185, 28, 28);
        doc.text(`${count} instance(s)`, xBadge + 3, y + 15);

        xBadge += 41;
      }
    });
    y += 33;
  }

  // --- PAGE 2+: STEP BREAKDOWN TABLE ---
  doc.addPage();
  y = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 58, 138);
  doc.text('CHRONOLOGICAL PROCESS BREAKDOWN', margin, y);
  y += 8;

  // Table header
  const colWidths = [24, 48, 28, 24, 56]; // Sum = 180
  const colNames = ['Time Block', 'Process Description', 'Lean Class', 'TIMWOODS', 'Improvement Suggestion'];
  const colHeadersX = [
    margin, 
    margin + colWidths[0], 
    margin + colWidths[0] + colWidths[1], 
    margin + colWidths[0] + colWidths[1] + colWidths[2], 
    margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3]
  ];

  const drawTableHeaderRow = () => {
    doc.setFillColor(243, 244, 246); // gray-100
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setDrawColor(209, 213, 219); // gray-300
    doc.setLineWidth(0.2);
    doc.line(margin, y + 8, margin + contentWidth, y + 8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81); // gray-700

    colNames.forEach((name, idx) => {
      doc.text(name, colHeadersX[idx] + 3, y + 5.5);
    });
    y += 8;
  };

  drawTableHeaderRow();

  results.forEach((step, index) => {
    const timeText = `${step.startTime || ''} - ${step.endTime || ''}`;
    
    // Split text into wrapped lines for description, suggestions, and also the time block!
    const linesTime = doc.splitTextToSize(timeText, colWidths[0] - 3);
    const linesDesc = doc.splitTextToSize(step.description || '', colWidths[1] - 5);
    const linesSugg = doc.splitTextToSize(step.suggestion || '', colWidths[4] - 5);
    
    // Determine the heights required by columns
    const textHeight = 4.2; // roughly height of a line of text (font height + leading)
    const padding = 6;
    const timeHeight = linesTime.length * textHeight + padding;
    const descHeight = linesDesc.length * textHeight + padding;
    const suggHeight = linesSugg.length * textHeight + padding;
    const rowHeight = Math.max(12, descHeight, suggHeight, timeHeight);

    // Page breaking alert!
    if (y + rowHeight > pageHeight - 18) {
      doc.addPage();
      y = 20;
      drawTableHeaderRow();
    }

    // Row zebra background stripe
    if (index % 2 === 1) {
      doc.setFillColor(249, 250, 251); // gray-50
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }

    // Base cell hairline gridlines
    doc.setDrawColor(243, 244, 246);
    doc.setLineWidth(0.15);
    doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

    // Text outputting
    // 1. Time Track (Monospace styled, split and wrapped)
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(31, 41, 55);
    let timeY = y + 4.5;
    linesTime.forEach((line: string) => {
      doc.text(line.trim(), colHeadersX[0] + 2, timeY);
      timeY += textHeight;
    });

    // 2. Process Step Description
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(31, 41, 55);
    let descY = y + 4.5;
    linesDesc.forEach((line: string) => {
      doc.text(line, colHeadersX[1] + 3, descY);
      descY += textHeight;
    });

    // 3. Category badge background coloring
    let catText = step.category || 'Value-Added';
    let bgRGB = [240, 253, 244]; // Green
    let textRGB = [21, 128, 61];
    if (step.category === StepCategory.INCIDENTAL_WASTE) {
      bgRGB = [254, 243, 199]; // Gold
      textRGB = [180, 83, 9];
    } else if (step.category === StepCategory.WASTE) {
      bgRGB = [255, 241, 242]; // Rose
      textRGB = [190, 24, 74];
    }

    doc.setFillColor(bgRGB[0], bgRGB[1], bgRGB[2]);
    doc.roundedRect(colHeadersX[2] + 2.5, y + (rowHeight / 2) - 3.5, colWidths[2] - 5, 7, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(textRGB[0], textRGB[1], textRGB[2]);
    doc.text(catText, colHeadersX[2] + (colWidths[2] / 2), y + (rowHeight / 2) + 0.8, { align: 'center' });

    // 4. Waste Type
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(111, 118, 130);
    const wasteType = step.wasteType && step.wasteType.toLowerCase() !== 'n/a' ? step.wasteType : '-';
    if (wasteType !== '-') {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(185, 28, 28);
    }
    doc.text(wasteType, colHeadersX[3] + (colWidths[3] / 2), y + (rowHeight / 2) + 0.8, { align: 'center' });

    // 5. Suggestions
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(75, 85, 99);
    let suggY = y + 4.5;
    linesSugg.forEach((line: string) => {
      doc.text(line, colHeadersX[4] + 3, suggY);
      suggY += textHeight;
    });

    y += rowHeight;
  });

  // Calculate and stamp header/footers on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let idx = 1; idx <= totalPages; idx++) {
    doc.setPage(idx);
    drawHeaderAndFooter(idx, totalPages);
  }

  return doc;
};
