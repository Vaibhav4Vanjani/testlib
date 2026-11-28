import { jsPDF } from 'jspdf';
import { formatDateDMY } from './dates';

export interface IReceiptData {
  receiptId: string;
  studentName: string;
  phone: string;
  email?: string;
  password?: string;
  studentIdCardNo: string;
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
  paymentMode: string;
  paymentStatus?: string;
  libraryName: string;
  libraryCode?: string;
  libraryAddress?: string;
  libraryPhone?: string;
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
    doc.text(`Code: ${data.libraryCode}`, margin, y + 5);
  }

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (data.libraryAddress) {
    doc.text(data.libraryAddress, margin, y + 10);
  }
  if (data.libraryPhone) {
    doc.text(`Phone: ${data.libraryPhone}`, margin, y + 14);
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
  doc.text(data.receiptId, pageWidth - margin - 70, 43);

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text('ENROLLMENT DATE (DD-MM-YYYY)', pageWidth - margin - 70, 49);
  doc.setTextColor(79, 70, 229);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(formatDateDMY(data.enrolledDate), pageWidth - margin - 70, 54);

  // 3. SECTION: STUDENT PERSONAL DETAILS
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
  doc.text('Phone Number:', col2, y);
  doc.text('ID Card Number:', col3, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.studentName, col1, y + 4.5);
  doc.text(data.phone, col2, y + 4.5);
  doc.text(data.studentIdCardNo || 'N/A', col3, y + 4.5);

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Aadhar Card No:', col1, y);
  doc.text('Login Email / ID:', col2, y);
  if (data.password) {
    doc.text('Initial Password:', col3, y);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(data.aadharNumber || 'Not Provided', col1, y + 4.5);
  doc.text(data.email || `${data.phone}@nextlib.com`, col2, y + 4.5);
  if (data.password) {
    doc.setTextColor(79, 70, 229);
    doc.text(data.password, col3, y + 4.5);
  }

  // 4. SECTION: MEMBERSHIP SHIFT & AMENITIES
  y += 12;
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, 'FD');
  doc.setTextColor(67, 56, 202);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('2. SHIFT TIMING & RESERVATIONS', margin + 4, y + 4.8);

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
  doc.text('Assigned Study Seat:', col1, y);
  doc.text('Assigned Locker:', col2, y);
  doc.text('Payment Status:', col3, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(data.seatNumber && data.seatNumber !== 'None' ? `Seat ${data.seatNumber}` : 'Unreserved / Flexible', col1, y + 4.5);
  doc.text(data.lockerNumber && data.lockerNumber !== 'None' ? `Locker ${data.lockerNumber}` : 'No Locker Assigned', col2, y + 4.5);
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
  doc.text('3. FEE BREAKDOWN & PAYMENT DETAILS', margin + 4, y + 4.8);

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
  const fileName = `Receipt-${cleanName}-${data.receiptId}.pdf`;
  doc.save(fileName);
}

export function printReceiptHtml(data: IReceiptData): void {
  const printWindow = window.open('', '_blank', 'width=800,height=900');
  if (!printWindow) return;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt - ${data.studentName} (${data.receiptId})</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
          body { padding: 24px; color: #0F172A; background-color: #FFF; line-height: 1.4; }
          .receipt-container { max-width: 650px; margin: 0 auto; border: 1.5px solid #CBD5E1; border-radius: 12px; padding: 28px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #E2E8F0; padding-bottom: 16px; margin-bottom: 18px; }
          .logo-badge { background: #4F46E5; color: #FFF; font-weight: 800; font-size: 13px; padding: 4px 10px; border-radius: 6px; display: inline-block; margin-bottom: 6px; }
          .title { font-size: 20px; font-weight: 800; color: #0F172A; }
          .subtitle { font-size: 12px; color: #64748B; margin-top: 2px; }
          .meta-box { background: #F8FAFC; border: 1px solid #E2E8F0; padding: 12px 16px; border-radius: 8px; text-align: right; }
          .meta-label { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
          .meta-val { font-size: 13px; font-weight: 800; color: #0F172A; margin-bottom: 4px; }
          .section-title { font-size: 11px; font-weight: 800; color: #4F46E5; text-transform: uppercase; letter-spacing: 0.05em; background: #EEF2FF; padding: 6px 12px; border-radius: 6px; margin: 16px 0 10px; }
          .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
          .label { font-size: 11px; color: #64748B; margin-bottom: 2px; }
          .val { font-size: 13px; font-weight: 700; color: #0F172A; }
          .val-highlight { color: #4F46E5; font-weight: 800; }
          .table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          .table th { background: #F8FAFC; text-align: left; font-size: 10.5px; padding: 8px; color: #475569; border-bottom: 1px solid #E2E8F0; }
          .table td { padding: 8px; font-size: 12px; border-bottom: 1px solid #F1F5F9; }
          .total-row { background: #EEF2FF; font-weight: 800; font-size: 14px; color: #4338CA; }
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
              <div class="logo-badge">NextLib ERP</div>
              <h1 class="title">${data.libraryName}</h1>
              ${data.libraryCode ? `<div class="subtitle">Code: ${data.libraryCode}</div>` : ''}
              ${data.libraryAddress ? `<div class="subtitle">${data.libraryAddress}</div>` : ''}
              ${data.libraryPhone ? `<div class="subtitle">📞 ${data.libraryPhone}</div>` : ''}
            </div>
            <div class="meta-box">
              <div class="meta-label">Receipt Number</div>
              <div class="meta-val">${data.receiptId}</div>
              <div class="meta-label">Enrollment Date (DD-MM-YYYY)</div>
              <div class="meta-val val-highlight">${formatDateDMY(data.enrolledDate)}</div>
            </div>
          </div>

          <div class="section-title">1. Student Details</div>
          <div class="grid-3">
            <div><div class="label">Full Name</div><div class="val">${data.studentName}</div></div>
            <div><div class="label">Phone Number</div><div class="val">${data.phone}</div></div>
            <div><div class="label">ID Card No</div><div class="val">${data.studentIdCardNo || 'N/A'}</div></div>
          </div>
          <div class="grid-3" style="margin-top: 8px;">
            <div><div class="label">Aadhar Number</div><div class="val">${data.aadharNumber || 'Not Provided'}</div></div>
            <div><div class="label">Email / Login ID</div><div class="val">${data.email || `${data.phone}@nextlib.com`}</div></div>
            ${data.password ? `<div><div class="label">Initial Password</div><div class="val val-highlight">${data.password}</div></div>` : ''}
          </div>

          <div class="section-title">2. Shift Timing & Reservations</div>
          <div class="grid-3">
            <div><div class="label">Membership Dates</div><div class="val">${formatDateDMY(data.fromDate)} to ${formatDateDMY(data.toDate)}</div></div>
            <div><div class="label">Daily Shift Hours</div><div class="val">${data.fromTime && data.toTime ? `${data.fromTime} - ${data.toTime}` : 'Full Day'}</div></div>
            <div><div class="label">Duration</div><div class="val">${data.durationLabel || `${data.monthsCount || 1} Month(s)`}</div></div>
          </div>
          <div class="grid-3" style="margin-top: 8px;">
            <div><div class="label">Assigned Seat</div><div class="val">${data.seatNumber && data.seatNumber !== 'None' ? `Seat ${data.seatNumber}` : 'Flexible / None'}</div></div>
            <div><div class="label">Assigned Locker</div><div class="val">${data.lockerNumber && data.lockerNumber !== 'None' ? `Locker ${data.lockerNumber}` : 'None'}</div></div>
            <div><div class="label">Payment Status</div><div class="val" style="color: #10B981;">PAID / APPROVED</div></div>
          </div>

          <div class="section-title">3. Fee Calculation & Payment Mode</div>
          <table class="table">
            <thead>
              <tr><th>Description</th><th style="text-align: right;">Amount (₹)</th></tr>
            </thead>
            <tbody>
              ${data.baseFee && data.baseFee > 0 ? `<tr><td>Base Library Shift Fee</td><td style="text-align: right;">₹${data.baseFee.toLocaleString()}</td></tr>` : ''}
              ${data.seatFee && data.seatFee > 0 ? `<tr><td>Reserved Seat Surcharge</td><td style="text-align: right;">₹${data.seatFee.toLocaleString()}</td></tr>` : ''}
              ${data.lockerFee && data.lockerFee > 0 ? `<tr><td>Secure Locker Rental</td><td style="text-align: right;">₹${data.lockerFee.toLocaleString()}</td></tr>` : ''}
              ${data.discountAmount && data.discountAmount > 0 ? `<tr><td style="color: #DC2626;">Referral Discount Applied</td><td style="text-align: right; color: #DC2626;">-₹${data.discountAmount.toLocaleString()}</td></tr>` : ''}
              <tr class="total-row">
                <td>Total Fee Paid (${data.paymentMode.replace(/_/g, ' ')})</td>
                <td style="text-align: right;">₹${data.totalAmount.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          <div class="footer">
            <div>NextLib Study Centre ERP • Retain this receipt for entry verification.</div>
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
