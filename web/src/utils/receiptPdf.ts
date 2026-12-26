import { jsPDF } from 'jspdf';
import { formatDateDMY } from './dates';

export interface IReceiptData {
  receiptId: string;
  studentName: string;
  phone: string;
  email?: string;
  password?: string;
  studentIdCardNo?: string;
  aadharNumber?: string;
  enrolledDate: string | Date;
  fromDate: string | Date;
  toDate: string | Date;
  fromTime?: string;
  toTime?: string;
  shiftHours?: number;
  monthsCount?: number;
  durationLabel?: string;
  seatNumber?: string;
  lockerNumber?: string;
  baseFee?: number;
  seatFee?: number;
  lockerFee?: number;
  discountAmount?: number;
  totalAmount: number;
  outstandingBalance?: number;
  paymentMode: string;
  paymentStatus?: string;
  transactionId?: string;
  libraryName: string;
  libraryCode?: string;
  libraryAddress?: string;
  libraryPhone?: string;
  libraryLogoUrl?: string;
}

export function cleanReceiptValue(val?: string | null): string | undefined {
  if (!val) return undefined;
  const trimmed = String(val).trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  if (['n/a', 'na', 'null', 'undefined', 'none', 'not provided'].includes(lower)) return undefined;
  return trimmed;
}

export function cleanFacilityValue(val?: string | null): string | undefined {
  const cleaned = cleanReceiptValue(val);
  if (!cleaned) return undefined;
  if (['unreserved', 'flexible', 'assigned'].includes(cleaned.toLowerCase())) return undefined;
  return cleaned;
}

export function formatReceiptNumber(rawId?: string | null): string {
  const cleaned = cleanReceiptValue(rawId);
  if (!cleaned) return 'NL-RCPT';
  const enrollMatch = cleaned.match(/^ENROLL-([a-zA-Z0-9]+)-(\d+)$/);
  if (enrollMatch) {
    return `NL-${enrollMatch[1].slice(-4).toUpperCase()}-${enrollMatch[2].slice(-6)}`;
  }
  if (cleaned.startsWith('REC-') || cleaned.startsWith('RCP-') || cleaned.startsWith('NL-')) {
    return cleaned.toUpperCase();
  }
  const stripped = cleaned.replace(/^-+/, '').replace(/[^a-zA-Z0-9-]/g, '');
  if (!stripped) return 'NL-RCPT';
  return stripped.length <= 14 ? stripped.toUpperCase() : `NL-${stripped.slice(-10).toUpperCase()}`;
}

export function generateEnrollmentReceiptPdf(data: IReceiptData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // 1. TOP HEADER BANNER
  doc.setFillColor(79, 70, 229); // #4F46E5 Brand Indigo
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('NEXTLIB STUDY CENTRE ERP', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('OFFICIAL STUDENT ENROLLMENT & FEE RECEIPT', margin, 19);

  doc.setFontSize(8);
  doc.text(`Generated: ${formatDateDMY(new Date())}`, pageWidth - margin, 12, { align: 'right' });

  // 2. LIBRARY & RECEIPT META
  let y = 36;
  doc.setTextColor(15, 23, 42); // #0F172A
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(data.libraryName || 'NextLib Study Centre', margin, y);

  if (data.libraryCode) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(79, 70, 229);
  }

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const cleanAddr = cleanReceiptValue(data.libraryAddress);
  const cleanLibPhone = cleanReceiptValue(data.libraryPhone);
  const receiptNo = formatReceiptNumber(data.receiptId);
  const cleanPhone = cleanReceiptValue(data.phone);
  const cleanAadhar = cleanReceiptValue(data.aadharNumber);
  const cleanSeat = cleanFacilityValue(data.seatNumber);
  const cleanLocker = cleanFacilityValue(data.lockerNumber);
  const cleanTxn = cleanReceiptValue(data.transactionId);

  if (cleanAddr) {
    doc.text(cleanAddr, margin, y + 10);
  }
  if (cleanLibPhone) {
    doc.text(`Phone: ${cleanLibPhone}`, margin, y + 14);
  }

  // Right Side: Receipt ID and Enrollment Date Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(pageWidth - margin - 75, 32, 75, 24, 2, 2, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('RECEIPT NUMBER', pageWidth - margin - 70, 38);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(receiptNo, pageWidth - margin - 70, 43);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text('PAYMENT DATE (DD-MM-YYYY)', pageWidth - margin - 70, 49);
  doc.setTextColor(79, 70, 229);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(formatDateDMY(data.enrolledDate), pageWidth - margin - 70, 54);

  // 3. SECTION: STUDENT PERSONAL DETAILS (Strictly collected & populated fields)
  y = 62;
  doc.setFillColor(238, 242, 255); // #EEF2FF
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, 'FD');
  doc.setTextColor(67, 56, 202); // #4338CA
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('1. STUDENT INFORMATION', margin + 4, y + 4.8);

  y += 11;
  const col1 = margin + 4;
  const col2 = margin + 65;
  const col3 = margin + 125;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Student Full Name:', col1, y);
  if (cleanPhone) doc.text('Phone Number:', col2, y);
  if (cleanAadhar) doc.text('Aadhar Number:', col3, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.studentName, col1, y + 4.5);
  if (cleanPhone) doc.text(cleanPhone, col2, y + 4.5);
  if (cleanAadhar) doc.text(cleanAadhar, col3, y + 4.5);

  // 4. SECTION: MEMBERSHIP SHIFT & AMENITIES
  y += 12;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, 'FD');
  doc.setTextColor(67, 56, 202);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('2. ENROLLMENT & PAYMENT DETAILS', margin + 4, y + 4.8);

  y += 11;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Membership Validity:', col1, y);
  doc.text('Daily Shift Timing:', col2, y);
  doc.text('Duration:', col3, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`${formatDateDMY(data.fromDate)} to ${formatDateDMY(data.toDate)}`, col1, y + 4.5);
  const timingText = data.fromTime && data.toTime ? `${data.fromTime} - ${data.toTime}` : 'Full Day Access';
  doc.text(timingText, col2, y + 4.5);
  doc.text(data.durationLabel || `${data.monthsCount || 1} Month(s)`, col3, y + 4.5);

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  if (cleanSeat) doc.text('Assigned Study Seat:', col1, y);
  if (cleanLocker) doc.text('Assigned Locker:', cleanSeat ? col2 : col1, y);
  doc.text('Payment Status:', col3, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  if (cleanSeat) doc.text(`Seat ${cleanSeat}`, col1, y + 4.5);
  if (cleanLocker) doc.text(`Locker ${cleanLocker}`, cleanSeat ? col2 : col1, y + 4.5);
  doc.setTextColor(16, 185, 129); // #10B981
  doc.text('PAID / APPROVED', col3, y + 4.5);

  // 5. SECTION: FEE BREAKDOWN & PAYMENT MODE
  y += 12;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, 'FD');
  doc.setTextColor(67, 56, 202);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('3. FEE BREAKDOWN & SUMMARY', margin + 4, y + 4.8);

  y += 11;
  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('FEE DESCRIPTION', margin + 4, y + 4);
  doc.text('AMOUNT (INR)', pageWidth - margin - 4, y + 4, { align: 'right' });

  y += 6;
  const drawRow = (label: string, amount: number, isDiscount = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(label, margin + 4, y + 4.5);
    doc.setFont('helvetica', 'bold');
    if (isDiscount) {
      doc.setTextColor(220, 38, 38);
      doc.text(`- Rs. ${amount.toLocaleString('en-IN')}`, pageWidth - margin - 4, y + 4.5, { align: 'right' });
    } else {
      doc.setTextColor(15, 23, 42);
      doc.text(`Rs. ${amount.toLocaleString('en-IN')}`, pageWidth - margin - 4, y + 4.5, { align: 'right' });
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + 6, margin + contentWidth, y + 6);
    y += 6;
  };

  if (data.baseFee && data.baseFee > 0) {
    drawRow('Base Study Centre Shift Fee', data.baseFee);
  }
  if (data.seatFee && data.seatFee > 0) {
    drawRow('Reserved Seat Surcharge', data.seatFee);
  }
  if (data.lockerFee && data.lockerFee > 0) {
    drawRow('Secure Locker Rental Fee', data.lockerFee);
  }
  if (data.discountAmount && data.discountAmount > 0) {
    drawRow('Referral Coupon Discount Applied', data.discountAmount, true);
  }
  if (!data.baseFee && !data.seatFee && !data.lockerFee && !data.discountAmount) {
    drawRow('Enrollment & Membership Fee', data.totalAmount);
  }

  // TOTAL ROW
  y += 2;
  doc.setFillColor(238, 242, 255);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(67, 56, 202);
  doc.text('TOTAL AMOUNT RECEIVED:', margin + 4, y + 6);
  doc.text(`Rs. ${data.totalAmount.toLocaleString('en-IN')}`, pageWidth - margin - 4, y + 6, { align: 'right' });

  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Payment Mode:', col1, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(data.paymentMode.replace(/_/g, ' '), col1 + 25, y);
  if (cleanTxn && cleanTxn !== receiptNo) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Reference ID:', col2, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(cleanTxn, col2 + 24, y);
  }

  // 6. FOOTER STAMP & INSTRUCTIONS
  y = 250;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, margin + contentWidth, y);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('TERMS & STUDENT INSTRUCTIONS:', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('• Please retain this receipt for attendance QR verification & identity validation at the study centre entry gate.', margin, y + 4);
  doc.text('• Log in at student portal using registered phone number to view seat schedule, study hours & renewal notices.', margin, y + 7.5);
  doc.text('• This is a computer-generated fee receipt verified by NextLib Reading Room & Study Centre ERP.', margin, y + 11);

  // Sign Box on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('AUTHORIZED SIGNATORY', pageWidth - margin - 45, y + 8, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(data.libraryName, pageWidth - margin - 45, y + 12, { align: 'center' });

  // SAVE FILE
  const cleanName = (data.studentName || 'Student').replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `Receipt-${cleanName}-${receiptNo}.pdf`;
  doc.save(fileName);
}

export async function generateReceiptPngBlob(data: IReceiptData): Promise<{ blob: Blob; fileName: string }> {
  const receiptNo = formatReceiptNumber(data.receiptId);
  const libName = cleanReceiptValue(data.libraryName) || 'NextLib Study Centre';
  const libCode = cleanReceiptValue(data.libraryCode);
  const libAddress = cleanReceiptValue(data.libraryAddress);
  const libPhone = cleanReceiptValue(data.libraryPhone);
  const cleanPhone = cleanReceiptValue(data.phone);
  const cleanAadhar = cleanReceiptValue(data.aadharNumber);
  const cleanSeat = cleanFacilityValue(data.seatNumber);
  const cleanLocker = cleanFacilityValue(data.lockerNumber);
  const cleanTxn = cleanReceiptValue(data.transactionId);

  const infoRows: Array<{ label: string; value: string; section: 'STUDENT' | 'PAYMENT' }> = [
    { label: 'Full Name', value: data.studentName, section: 'STUDENT' },
    ...(cleanPhone ? [{ label: 'Phone Number', value: cleanPhone, section: 'STUDENT' as const }] : []),
    ...(cleanAadhar ? [{ label: 'Aadhar Number', value: cleanAadhar, section: 'STUDENT' as const }] : []),
    {
      label: 'Fee Period',
      value: `${formatDateDMY(data.fromDate)} -> ${formatDateDMY(data.toDate)}`,
      section: 'PAYMENT',
    },
    {
      label: 'Duration',
      value: data.durationLabel || `${data.monthsCount || 1} Month(s)`,
      section: 'PAYMENT',
    },
    ...(data.fromTime && data.toTime
      ? [{ label: 'Study Slot', value: `${data.fromTime} - ${data.toTime}`, section: 'PAYMENT' as const }]
      : []),
    ...(cleanSeat ? [{ label: 'Reserved Seat', value: `Seat ${cleanSeat}`, section: 'PAYMENT' as const }] : []),
    ...(cleanLocker ? [{ label: 'Assigned Locker', value: `Locker ${cleanLocker}`, section: 'PAYMENT' as const }] : []),
    ...(cleanTxn && cleanTxn !== receiptNo
      ? [{ label: 'Reference / UTR ID', value: cleanTxn, section: 'PAYMENT' as const }]
      : []),
    ...(typeof data.outstandingBalance === 'number' && data.outstandingBalance > 0
      ? [{ label: 'Outstanding Balance', value: `Rs. ${data.outstandingBalance.toLocaleString('en-IN')}`, section: 'PAYMENT' as const }]
      : []),
  ];

  const feeRows: Array<{ label: string; value: string; discount?: boolean }> = [];
  if (data.baseFee && data.baseFee > 0) {
    feeRows.push({ label: 'Study Centre Membership Fee', value: `Rs. ${data.baseFee.toLocaleString('en-IN')}` });
  }
  if (data.seatFee && data.seatFee > 0) {
    feeRows.push({ label: 'Reserved Seat Fee', value: `Rs. ${data.seatFee.toLocaleString('en-IN')}` });
  }
  if (data.lockerFee && data.lockerFee > 0) {
    feeRows.push({ label: 'Locker Rental Fee', value: `Rs. ${data.lockerFee.toLocaleString('en-IN')}` });
  }
  if (data.discountAmount && data.discountAmount > 0) {
    feeRows.push({
      label: 'Referral Discount',
      value: `-Rs. ${data.discountAmount.toLocaleString('en-IN')}`,
      discount: true,
    });
  }
  if (feeRows.length === 0) {
    feeRows.push({
      label: 'Enrollment & Membership Fee',
      value: `Rs. ${(data.totalAmount || 0).toLocaleString('en-IN')}`,
    });
  }

  const studentRows = infoRows.filter((r) => r.section === 'STUDENT');
  const paymentRows = infoRows.filter((r) => r.section === 'PAYMENT');
  const libSubCount = (libCode ? 1 : 0) + (libAddress ? 1 : 0) + (libPhone ? 1 : 0);

  const width = 920;
  const totalHeight =
    250 +
    libSubCount * 26 +
    studentRows.length * 46 +
    paymentRows.length * 46 +
    feeRows.length * 46 +
    210;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Outer light ERP backdrop
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, width, totalHeight);

  const pad = 36;
  const cardW = width - pad * 2;
  const cardH = totalHeight - pad * 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pad, pad, cardW, cardH, 20);
  ctx.fill();
  ctx.stroke();

  // Accent header strip
  ctx.fillStyle = '#1E40AF';
  ctx.fillRect(pad, pad, cardW, 10);

  let y = pad + 44;
  const innerX = pad + 32;
  const innerW = cardW - 64;

  // Badge & PAID pill
  ctx.fillStyle = '#EFF6FF';
  ctx.fillRect(innerX, y - 16, 130, 26);
  ctx.fillStyle = '#1E40AF';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('FEE RECEIPT', innerX + 14, y + 2);

  ctx.fillStyle = '#DCFCE7';
  ctx.beginPath();
  ctx.roundRect(innerX + innerW - 86, y - 16, 86, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#166534';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAID', innerX + innerW - 43, y + 2);
  ctx.textAlign = 'left';

  y += 38;
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(libName, innerX, y);
  ctx.fillStyle = '#64748B';
  ctx.font = '15px sans-serif';
  if (libAddress) {
    y += 24;
    ctx.fillText(libAddress, innerX, y);
  }
  if (libPhone) {
    y += 24;
    ctx.fillText(`Phone: ${libPhone}`, innerX, y);
  }

  // Receipt Meta bar
  y += 24;
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(innerX, y, innerW, 68, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('RECEIPT NO.', innerX + 18, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText('PAYMENT DATE', innerX + innerW - 18, y + 24);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(receiptNo, innerX + 18, y + 50);
  ctx.fillStyle = '#1E40AF';
  ctx.textAlign = 'right';
  ctx.fillText(formatDateDMY(data.enrolledDate), innerX + innerW - 18, y + 50);
  ctx.textAlign = 'left';

  const drawSection = (title: string, rows: Array<{ label: string; value: string; discount?: boolean }>) => {
    y += 32;
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(title, innerX, y);
    y += 12;

    const boxH = rows.length * 44;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(innerX, y, innerW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    rows.forEach((row, idx) => {
      const rowY = y + idx * 44;
      if (idx > 0) {
        ctx.strokeStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.moveTo(innerX, rowY);
        ctx.lineTo(innerX + innerW, rowY);
        ctx.stroke();
      }
      ctx.fillStyle = '#64748B';
      ctx.font = '15px sans-serif';
      ctx.fillText(row.label, innerX + 18, rowY + 28);
      ctx.fillStyle = row.discount ? '#15803D' : '#0F172A';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(row.value, innerX + innerW - 18, rowY + 28);
      ctx.textAlign = 'left';
    });
    y += boxH;
  };

  y += 68;
  drawSection('STUDENT INFORMATION', studentRows);
  drawSection('PAYMENT DETAILS', paymentRows);
  drawSection('FEE BREAKDOWN', feeRows);

  y += 14;
  ctx.fillStyle = '#EFF6FF';
  ctx.beginPath();
  ctx.roundRect(innerX, y, innerW, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Total Amount Paid', innerX + 18, y + 35);
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Rs. ${(data.totalAmount || 0).toLocaleString('en-IN')}`, innerX + innerW - 18, y + 37);
  ctx.textAlign = 'left';

  y += 74;
  ctx.fillStyle = '#F0FDF4';
  ctx.strokeStyle = '#BBF7D0';
  ctx.beginPath();
  ctx.roundRect(innerX, y, innerW, 58, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#166534';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Payment Confirmed', innerX + 16, y + 24);
  ctx.fillStyle = '#15803D';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Received and recorded by ${libName}.`, innerX + 16, y + 45);

  const cleanName = (data.studentName || 'Student').replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `Receipt-${cleanName}-${receiptNo}.png`;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG receipt'));
    }, 'image/png');
  });

  return { blob, fileName };
}

export function printReceiptHtml(data: IReceiptData): void {
  const printWindow = window.open('', '_blank', 'width=800,height=900');
  if (!printWindow) return;

  const receiptNo = formatReceiptNumber(data.receiptId);
  const cleanCode = cleanReceiptValue(data.libraryCode);
  const cleanAddr = cleanReceiptValue(data.libraryAddress);
  const cleanLibPhone = cleanReceiptValue(data.libraryPhone);
  const cleanPhone = cleanReceiptValue(data.phone);
  const cleanAadhar = cleanReceiptValue(data.aadharNumber);
  const cleanSeat = cleanFacilityValue(data.seatNumber);
  const cleanLocker = cleanFacilityValue(data.lockerNumber);
  const cleanTxn = cleanReceiptValue(data.transactionId);

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt - ${data.studentName} (${receiptNo})</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
          body { padding: 24px; color: #0F172A; background-color: #FFF; line-height: 1.4; }
          .receipt-container { max-width: 650px; margin: 0 auto; border: 1.5px solid #CBD5E1; border-radius: 12px; padding: 28px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #E2E8F0; padding-bottom: 16px; margin-bottom: 18px; }
          .logo-badge { background: #1E40AF; color: #FFF; font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 6px; display: inline-block; margin-bottom: 6px; }
          .title { font-size: 20px; font-weight: 800; color: #0F172A; }
          .subtitle { font-size: 12px; color: #64748B; margin-top: 2px; }
          .meta-box { background: #F8FAFC; border: 1px solid #E2E8F0; padding: 12px 16px; border-radius: 8px; text-align: right; }
          .meta-label { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
          .meta-val { font-size: 13px; font-weight: 800; color: #0F172A; margin-bottom: 4px; }
          .section-title { font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase; letter-spacing: 0.05em; background: #EEF2FF; padding: 6px 12px; border-radius: 6px; margin: 16px 0 10px; }
          .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
          .label { font-size: 11px; color: #64748B; margin-bottom: 2px; }
          .val { font-size: 13px; font-weight: 700; color: #0F172A; }
          .val-highlight { color: #1E40AF; font-weight: 800; }
          .table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          .table th { background: #F8FAFC; text-align: left; font-size: 10.5px; padding: 8px; color: #475569; border-bottom: 1px solid #E2E8F0; }
          .table td { padding: 8px; font-size: 12px; border-bottom: 1px solid #F1F5F9; }
          .total-row { background: #EEF2FF; font-weight: 800; font-size: 14px; color: #1E3A8A; }
          .total-row td { padding: 10px 8px; }
          .footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #E2E8F0; font-size: 10px; color: #64748B; display: flex; justify-content: space-between; }
          @media print {
            body { padding: 0; }
            .receipt-container { border: none; padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="receipt-container">
          <div class="header">
            <div>
              <div class="logo-badge">Official Fee Receipt</div>
            </div>
            <div class="meta-box">
              <div class="meta-label">Receipt Number</div>
              <div class="meta-val">${receiptNo}</div>
              <div class="meta-label">Payment Date</div>
              <div class="meta-val val-highlight">${formatDateDMY(data.enrolledDate)}</div>
            </div>
          </div>

          <div class="section-title">1. Student Information</div>
          <div class="grid-3">
            <div><div class="label">Full Name</div><div class="val">${data.studentName}</div></div>
            ${cleanPhone ? `<div><div class="label">Phone Number</div><div class="val">${cleanPhone}</div></div>` : ''}
            ${cleanAadhar ? `<div><div class="label">Aadhar Number</div><div class="val">${cleanAadhar}</div></div>` : ''}
          </div>

          <div class="section-title">2. Payment &amp; Plan Details</div>
          <div class="grid-3">
            <div><div class="label">Membership Period</div><div class="val">${formatDateDMY(data.fromDate)} to ${formatDateDMY(data.toDate)}</div></div>
            <div><div class="label">Daily Shift Hours</div><div class="val">${data.fromTime && data.toTime ? `${data.fromTime} - ${data.toTime}` : 'Full Day'}</div></div>
            <div><div class="label">Duration</div><div class="val">${data.durationLabel || `${data.monthsCount || 1} Month(s)`}</div></div>
            ${cleanSeat ? `<div><div class="label">Assigned Seat</div><div class="val">Seat ${cleanSeat}</div></div>` : ''}
            ${cleanLocker ? `<div><div class="label">Assigned Locker</div><div class="val">Locker ${cleanLocker}</div></div>` : ''}
            ${cleanTxn && cleanTxn !== receiptNo ? `<div><div class="label">Reference ID</div><div class="val">${cleanTxn}</div></div>` : ''}
            <div><div class="label">Payment Status</div><div class="val" style="color: #10B981;">PAID</div></div>
          </div>

          <div class="section-title">3. Fee Breakdown</div>
          <table class="table">
            <thead>
              <tr><th>Description</th><th style="text-align: right;">Amount (₹)</th></tr>
            </thead>
            <tbody>
              ${data.baseFee && data.baseFee > 0 ? `<tr><td>Base Library Shift Fee</td><td style="text-align: right;">₹${data.baseFee.toLocaleString()}</td></tr>` : ''}
              ${data.seatFee && data.seatFee > 0 ? `<tr><td>Reserved Seat Surcharge</td><td style="text-align: right;">₹${data.seatFee.toLocaleString()}</td></tr>` : ''}
              ${data.lockerFee && data.lockerFee > 0 ? `<tr><td>Secure Locker Rental</td><td style="text-align: right;">₹${data.lockerFee.toLocaleString()}</td></tr>` : ''}
              ${data.discountAmount && data.discountAmount > 0 ? `<tr><td style="color: #DC2626;">Referral Discount Applied</td><td style="text-align: right; color: #DC2626;">-₹${data.discountAmount.toLocaleString()}</td></tr>` : ''}
              ${!data.baseFee && !data.seatFee && !data.lockerFee && !data.discountAmount ? `<tr><td>Enrollment &amp; Membership Fee</td><td style="text-align: right;">₹${data.totalAmount.toLocaleString()}</td></tr>` : ''}
              <tr class="total-row">
                <td>Total Amount Paid (${data.paymentMode.replace(/_/g, ' ')})</td>
                <td style="text-align: right;">₹${data.totalAmount.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          <div class="footer">
            <div>Payment confirmed and recorded • ${data.libraryName}</div>
            <div style="text-align: right; font-weight: 700;">Authorized Signatory - ${data.libraryName}</div>
          </div>
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
