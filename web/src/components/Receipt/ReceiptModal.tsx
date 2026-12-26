import React, { useState } from 'react';
import { Modal } from '../UI/Modal';
import { Download, Printer, Copy, Image as ImageIcon, Share2, CheckCircle2 } from 'lucide-react';
import {
  generateEnrollmentReceiptPdf,
  generateReceiptPngBlob,
  printReceiptHtml,
  cleanReceiptValue,
  cleanFacilityValue,
  formatReceiptNumber,
  type IReceiptData,
} from '../../utils/receiptPdf';
import { formatDateDMY } from '../../utils/dates';
import { useToast } from '../UI/Toast';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: IReceiptData | null;
  onNavigateToReceipts?: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  receiptData,
  onNavigateToReceipts,
}) => {
  const toast = useToast();
  const [exportingPng, setExportingPng] = useState(false);

  if (!receiptData) return null;

  const receiptNo = formatReceiptNumber(receiptData.receiptId);
  const libName = cleanReceiptValue(receiptData.libraryName) || 'NextLib Study Centre';
  const libCode = cleanReceiptValue(receiptData.libraryCode);
  const libAddress = cleanReceiptValue(receiptData.libraryAddress);
  const libPhone = cleanReceiptValue(receiptData.libraryPhone);
  const cleanPhone = cleanReceiptValue(receiptData.phone);
  const cleanAadhar = cleanReceiptValue(receiptData.aadharNumber);
  const cleanSeat = cleanFacilityValue(receiptData.seatNumber);
  const cleanLocker = cleanFacilityValue(receiptData.lockerNumber);
  const cleanTxn = cleanReceiptValue(receiptData.transactionId);

  const buildPlainText = () =>
    [
      `${libName} — Official Fee Receipt`,
      `Receipt No: ${receiptNo}`,
      `Payment Date: ${formatDateDMY(receiptData.enrolledDate)}`,
      `Status: PAID`,
      `Student Name: ${receiptData.studentName}`,
      cleanPhone ? `Phone: ${cleanPhone}` : '',
      cleanAadhar ? `Aadhar No: ${cleanAadhar}` : '',
      `Membership Period: ${formatDateDMY(receiptData.fromDate)} to ${formatDateDMY(receiptData.toDate)}`,
      receiptData.fromTime && receiptData.toTime ? `Daily Shift: ${receiptData.fromTime} - ${receiptData.toTime}` : '',
      cleanSeat ? `Reserved Seat: Seat ${cleanSeat}` : '',
      cleanLocker ? `Assigned Locker: Locker ${cleanLocker}` : '',
      `Amount Paid (${(receiptData.paymentMode || 'CASH').replace(/_/g, ' ')}): Rs. ${(receiptData.totalAmount || 0).toLocaleString('en-IN')}`,
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopyText = () => {
    navigator.clipboard.writeText(buildPlainText());
    toast.success('Receipt summary copied to clipboard!');
  };

  const handleDownloadPdf = () => {
    try {
      generateEnrollmentReceiptPdf(receiptData);
      toast.success('Receipt PDF downloaded successfully!');
    } catch (e: any) {
      console.error(e);
      toast.error('Failed to generate PDF');
    }
  };

  const handleDownloadPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { blob, fileName } = await generateReceiptPngBlob(receiptData);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Receipt PNG image downloaded!');
    } catch (e: any) {
      console.error(e);
      toast.error('Failed to export receipt PNG');
    } finally {
      setExportingPng(false);
    }
  };

  const handleSharePng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const { blob, fileName } = await generateReceiptPngBlob(receiptData);
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Fee Receipt - ${receiptData.studentName}`,
          files: [file],
        });
        return;
      }
      // Graceful fallback when native image sharing isn't supported in the browser
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Browser share unavailable — PNG downloaded instead!');
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        toast.error('Unable to share receipt image');
      }
    } finally {
      setExportingPng(false);
    }
  };

  const handlePrint = () => {
    printReceiptHtml(receiptData);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Official Fee Receipt">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '80vh', overflowY: 'auto', paddingRight: '4px' }}>
        <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '14px', textAlign: 'center' }}>
          <CheckCircle2 size={32} style={{ color: '#16A34A', margin: '0 auto 6px' }} />
          <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0F172A' }}>Payment Confirmed & Receipt Ready</h3>
          <p style={{ fontSize: '12.5px', color: '#475569', marginTop: '2px' }}>
            Download as high-quality PNG or PDF, or share with the student.
          </p>
        </div>

        <div
          id="receipt-print-area"
          style={{
            backgroundColor: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
          }}
        >
          {/* INSTITUTION & RECEIPT HEADER */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #F1F5F9', paddingBottom: '14px', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ backgroundColor: '#EFF6FF', color: '#1E40AF', fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Fee Receipt
                </span>
                <span style={{ backgroundColor: '#DCFCE7', color: '#166534', fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>
                  PAID
                </span>
              </div>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px 14px', textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Receipt No</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>{receiptNo}</div>
              <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', marginTop: '4px' }}>Payment Date</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#1E40AF' }}>{formatDateDMY(receiptData.enrolledDate)}</div>
            </div>
          </div>

          {/* STUDENT INFORMATION */}
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Student Information
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>FULL NAME</span>
                <strong style={{ fontSize: '13px', color: '#0F172A' }}>{receiptData.studentName}</strong>
              </div>
              {cleanPhone && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>PHONE NUMBER</span>
                  <strong style={{ fontSize: '13px', color: '#0F172A' }}>{cleanPhone}</strong>
                </div>
              )}
              {cleanAadhar && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>AADHAR NUMBER</span>
                  <strong style={{ fontSize: '13px', color: '#0F172A' }}>{cleanAadhar}</strong>
                </div>
              )}
            </div>
          </div>

          {/* PAYMENT & PLAN DETAILS */}
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Payment Details
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '10px' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>FEE PERIOD</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>
                  {formatDateDMY(receiptData.fromDate)} → {formatDateDMY(receiptData.toDate)}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>DAILY SHIFT</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>
                  {receiptData.fromTime && receiptData.toTime ? `${receiptData.fromTime} - ${receiptData.toTime}` : 'Full Day'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>DURATION</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>
                  {receiptData.durationLabel || `${receiptData.monthsCount || 1} Month(s)`}
                </strong>
              </div>
              {cleanSeat && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>RESERVED SEAT</span>
                  <strong style={{ fontSize: '12.5px', color: '#15803D' }}>Seat {cleanSeat}</strong>
                </div>
              )}
              {cleanLocker && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>ASSIGNED LOCKER</span>
                  <strong style={{ fontSize: '12.5px', color: '#15803D' }}>Locker {cleanLocker}</strong>
                </div>
              )}
              {cleanTxn && cleanTxn !== receiptNo && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>REFERENCE ID</span>
                  <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>{cleanTxn}</strong>
                </div>
              )}
            </div>

            <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <tbody>
                  {receiptData.baseFee !== undefined && receiptData.baseFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Study Centre Membership Fee</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.baseFee.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {receiptData.seatFee !== undefined && receiptData.seatFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Reserved Seat Fee</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.seatFee.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {receiptData.lockerFee !== undefined && receiptData.lockerFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Locker Rental Fee</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.lockerFee.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {receiptData.discountAmount !== undefined && receiptData.discountAmount > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9', color: '#15803D' }}>
                      <td style={{ padding: '8px 12px' }}>Referral Discount</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>-₹{receiptData.discountAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  {!receiptData.baseFee && !receiptData.seatFee && !receiptData.lockerFee && !receiptData.discountAmount && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Enrollment & Membership Fee</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{(receiptData.totalAmount || 0).toLocaleString('en-IN')}</td>
                    </tr>
                  )}
                  <tr style={{ backgroundColor: '#EFF6FF', fontWeight: 800, fontSize: '14px', color: '#1E3A8A' }}>
                    <td style={{ padding: '12px' }}>TOTAL PAID ({(receiptData.paymentMode || 'CASH').replace(/_/g, ' ')})</td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '16px' }}>₹{(receiptData.totalAmount || 0).toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
          <button
            className="btn btn-primary"
            style={{ padding: '12px', fontSize: '14px', fontWeight: 800 }}
            onClick={handleDownloadPng}
            disabled={exportingPng}
          >
            <ImageIcon size={16} /> Download PNG Image
          </button>

          <button
            className="btn btn-secondary"
            style={{ padding: '12px', fontSize: '14px', fontWeight: 700 }}
            onClick={handleSharePng}
            disabled={exportingPng}
          >
            <Share2 size={16} /> Share Receipt Image
          </button>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            onClick={handleDownloadPdf}
          >
            <Download size={14} /> PDF
          </button>

          <button
            className="btn btn-secondary"
            style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            onClick={handlePrint}
          >
            <Printer size={14} /> Print
          </button>

          <button
            className="btn btn-secondary"
            style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            onClick={handleCopyText}
          >
            <Copy size={14} /> Copy Text
          </button>

          {onNavigateToReceipts && (
            <button
              className="btn btn-secondary"
              style={{ flex: 1, padding: '10px', fontSize: '13px' }}
              onClick={onNavigateToReceipts}
            >
              All Receipts
            </button>
          )}

          <button
            className="btn btn-secondary"
            style={{ padding: '10px 18px', fontSize: '13px' }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};
