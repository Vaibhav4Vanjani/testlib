import React from 'react';
import { Modal } from '../UI/Modal';
import { Download, Printer, Copy, CheckCircle2 } from 'lucide-react';
import { generateEnrollmentReceiptPdf, printReceiptHtml, type IReceiptData } from '../../utils/receiptPdf';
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

  if (!receiptData) return null;

  const handleCopyCredentials = () => {
    const creds = `Student Enrollment Receipt:\nName: ${receiptData.studentName}\nPhone: ${receiptData.phone}\nStudent ID: ${receiptData.studentIdCardNo}\nPassword: ${receiptData.password || 'N/A'}\nEnrolled Date: ${formatDateDMY(receiptData.enrolledDate)}\nAmount Paid: Rs. ${receiptData.totalAmount}`;
    navigator.clipboard.writeText(creds);
    toast.success('Receipt details copied to clipboard!');
  };

  const handleDownloadPdf = () => {
    try {
      generateEnrollmentReceiptPdf(receiptData);
      toast.success('Receipt PDF downloaded successfully! 📄');
    } catch (e: any) {
      console.error(e);
      toast.error('Failed to generate PDF');
    }
  };

  const handlePrint = () => {
    printReceiptHtml(receiptData);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🎉 Enrollment Completed — Fee Receipt">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '80vh', overflowY: 'auto', paddingRight: '4px' }}>
        {/* TOP STATUS HEADER */}
        <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
          <CheckCircle2 size={36} style={{ color: '#16A34A', margin: '0 auto 6px' }} />
          <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>Enrollment Confirmed & Fee Received</h3>
          <p style={{ fontSize: '13px', color: '#64748B', marginTop: '2px' }}>
            Official enrollment receipt generated. Download PDF or print for the student.
          </p>
        </div>

        {/* PRINTABLE RECEIPT CARD PREVIEW */}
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
          {/* HEADER ROW */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #F1F5F9', paddingBottom: '14px' }}>
            <div>
              <span style={{ backgroundColor: '#EEF2FF', color: '#4F46E5', fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                NextLib ERP Verified Receipt
              </span>
              <h2 style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{receiptData.libraryName}</h2>
              {receiptData.libraryCode && <div style={{ fontSize: '12px', color: '#64748B' }}>Code: <strong>{receiptData.libraryCode}</strong></div>}
              {receiptData.libraryAddress && <div style={{ fontSize: '11px', color: '#64748B' }}>{receiptData.libraryAddress}</div>}
              {receiptData.libraryPhone && <div style={{ fontSize: '11px', color: '#64748B' }}>📞 {receiptData.libraryPhone}</div>}
            </div>

            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px 14px', textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Receipt No</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A' }}>{receiptData.receiptId}</div>
              <div style={{ fontSize: '10px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', marginTop: '4px' }}>Enrolled Date</div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#4F46E5' }}>📅 {formatDateDMY(receiptData.enrolledDate)}</div>
            </div>
          </div>

          {/* 1. STUDENT DETAILS */}
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#4F46E5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              1. Student Details
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '8px', border: '1px solid #F1F5F9' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>FULL NAME</span>
                <strong style={{ fontSize: '13px', color: '#0F172A' }}>{receiptData.studentName}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>PHONE NUMBER</span>
                <strong style={{ fontSize: '13px', color: '#0F172A' }}>📞 {receiptData.phone}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>STUDENT ID CARD NO</span>
                <strong style={{ fontSize: '13px', color: '#4F46E5' }}>{receiptData.studentIdCardNo || 'N/A'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>AADHAR CARD NO</span>
                <strong style={{ fontSize: '13px', color: '#0F172A' }}>{receiptData.aadharNumber || 'N/A'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>LOGIN EMAIL / ID</span>
                <strong style={{ fontSize: '13px', color: '#0F172A' }}>{receiptData.email || `${receiptData.phone}@nextlib.com`}</strong>
              </div>
              {receiptData.password && (
                <div>
                  <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>INITIAL PASSWORD</span>
                  <code style={{ fontSize: '13px', fontWeight: 800, color: '#4F46E5', backgroundColor: '#EEF2FF', padding: '1px 6px', borderRadius: '4px' }}>
                    {receiptData.password}
                  </code>
                </div>
              )}
            </div>
          </div>

          {/* 2. SHIFT TIMING & RESERVATIONS */}
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#4F46E5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              2. Shift Timing & Reservations
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '8px', border: '1px solid #F1F5F9' }}>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>MEMBERSHIP DATES</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>
                  {formatDateDMY(receiptData.fromDate)} → {formatDateDMY(receiptData.toDate)}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>DAILY SHIFT HOURS</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>
                  ⏰ {receiptData.fromTime && receiptData.toTime ? `${receiptData.fromTime} - ${receiptData.toTime}` : 'Full Day'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>DURATION</span>
                <strong style={{ fontSize: '12.5px', color: '#0F172A' }}>{receiptData.durationLabel || `${receiptData.monthsCount || 1} Month(s)`}</strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>ASSIGNED SEAT</span>
                <strong style={{ fontSize: '12.5px', color: receiptData.seatNumber && receiptData.seatNumber !== 'None' ? '#16A34A' : '#64748B' }}>
                  🪑 {receiptData.seatNumber && receiptData.seatNumber !== 'None' ? `Seat ${receiptData.seatNumber}` : 'Unreserved'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>ASSIGNED LOCKER</span>
                <strong style={{ fontSize: '12.5px', color: receiptData.lockerNumber && receiptData.lockerNumber !== 'None' ? '#16A34A' : '#64748B' }}>
                  🔒 {receiptData.lockerNumber && receiptData.lockerNumber !== 'None' ? `Locker ${receiptData.lockerNumber}` : 'None'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '10.5px', color: '#64748B', display: 'block' }}>STATUS</span>
                <span className="badge badge-success" style={{ fontSize: '11px', fontWeight: 800 }}>
                  🟢 PAID & ACTIVE
                </span>
              </div>
            </div>
          </div>

          {/* 3. FEE BREAKDOWN & PAYMENT */}
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#4F46E5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              3. Fee Breakdown & Payment Details
            </div>
            <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <tbody>
                  {receiptData.baseFee !== undefined && receiptData.baseFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Base Library Shift Fee</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.baseFee.toLocaleString()}</td>
                    </tr>
                  )}
                  {receiptData.seatFee !== undefined && receiptData.seatFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Seat Reservation Surcharge</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.seatFee.toLocaleString()}</td>
                    </tr>
                  )}
                  {receiptData.lockerFee !== undefined && receiptData.lockerFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '8px 12px', color: '#475569' }}>Secure Locker Rental Surcharge</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>₹{receiptData.lockerFee.toLocaleString()}</td>
                    </tr>
                  )}
                  {receiptData.discountAmount !== undefined && receiptData.discountAmount > 0 && (
                    <tr style={{ borderBottom: '1px solid #F1F5F9', color: '#DC2626' }}>
                      <td style={{ padding: '8px 12px' }}>Referral Coupon Discount</td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>-₹{receiptData.discountAmount.toLocaleString()}</td>
                    </tr>
                  )}
                  <tr style={{ backgroundColor: '#EEF2FF', fontWeight: 800, fontSize: '14px', color: '#4338CA' }}>
                    <td style={{ padding: '12px' }}>TOTAL FEE PAID ({receiptData.paymentMode.replace(/_/g, ' ')})</td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '16px' }}>₹{receiptData.totalAmount.toLocaleString()}</td>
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
            onClick={handleDownloadPdf}
          >
            <Download size={16} /> Download as PDF
          </button>

          <button
            className="btn btn-secondary"
            style={{ padding: '12px', fontSize: '14px', fontWeight: 700 }}
            onClick={handlePrint}
          >
            <Printer size={16} /> Print Receipt
          </button>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className="btn btn-secondary"
            style={{ flex: 1, padding: '10px', fontSize: '13px' }}
            onClick={handleCopyCredentials}
          >
            <Copy size={14} /> Copy Receipt Text
          </button>

          {onNavigateToReceipts && (
            <button
              className="btn btn-secondary"
              style={{ flex: 1, padding: '10px', fontSize: '13px' }}
              onClick={onNavigateToReceipts}
            >
              📄 View All Receipts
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
