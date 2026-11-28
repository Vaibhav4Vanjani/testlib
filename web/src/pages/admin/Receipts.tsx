import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { apiRequest } from '../../services/api.client';
import { Search, Download, Eye, Calendar, RefreshCw, FileText, User, Armchair, Lock, Edit3 } from 'lucide-react';
import { ReceiptModal } from '../../components/Receipt/ReceiptModal';
import { generateEnrollmentReceiptPdf, type IReceiptData } from '../../utils/receiptPdf';
import { formatDateDMY } from '../../utils/dates';
import { useToast } from '../../components/UI/Toast';
import { Modal } from '../../components/UI/Modal';

export const AdminReceipts: React.FC = () => {
  const toast = useToast();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Selected receipt for Modal preview
  const [selectedReceipt, setSelectedReceipt] = useState<IReceiptData | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Update Enrollment Date Modal State
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [selectedForDateEdit, setSelectedForDateEdit] = useState<any | null>(null);
  const [newEnrolledDate, setNewEnrolledDate] = useState('');
  const [updatingDate, setUpdatingDate] = useState(false);

  const fetchReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/admin/receipts${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
      if (res.success && res.data) {
        setReceipts(res.data || []);
      }
    } catch (e) {
      console.error('Failed to fetch receipts:', e);
      toast.error('Failed to load receipts');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReceipts();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchReceipts]);

  const filteredReceipts = useMemo(() => {
    if (!search.trim()) return receipts;
    const q = search.toLowerCase();
    return receipts.filter((r) =>
      r.studentName?.toLowerCase().includes(q) ||
      r.phone?.includes(q) ||
      r.studentIdCardNo?.toLowerCase().includes(q) ||
      r.receiptId?.toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const stats = useMemo(() => {
    const totalCount = receipts.length;
    const totalRevenue = receipts.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const withSeats = receipts.filter((r) => r.seatNumber && r.seatNumber !== 'None' && r.seatNumber !== 'Unreserved').length;
    return { totalCount, totalRevenue, withSeats };
  }, [receipts]);

  const handleOpenReceiptModal = (r: any) => {
    const receiptData: IReceiptData = {
      receiptId: r.receiptId,
      studentName: r.studentName,
      phone: r.phone,
      email: r.email,
      studentIdCardNo: r.studentIdCardNo,
      aadharNumber: r.aadharNumber,
      enrolledDate: r.enrolledDate,
      fromDate: r.fromDate,
      toDate: r.toDate,
      fromTime: r.fromTime,
      toTime: r.toTime,
      shiftHours: r.shiftHours,
      monthsCount: r.monthsCount,
      seatNumber: r.seatNumber,
      lockerNumber: r.lockerNumber,
      totalAmount: r.amount,
      paymentMode: r.paymentMethod,
      libraryName: r.libraryName,
      libraryCode: r.libraryCode,
      libraryAddress: r.libraryAddress,
      libraryPhone: r.libraryPhone,
    };
    setSelectedReceipt(receiptData);
    setModalOpen(true);
  };

  const handleDownloadPdf = (r: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const receiptData: IReceiptData = {
        receiptId: r.receiptId,
        studentName: r.studentName,
        phone: r.phone,
        email: r.email,
        studentIdCardNo: r.studentIdCardNo,
        aadharNumber: r.aadharNumber,
        enrolledDate: r.enrolledDate,
        fromDate: r.fromDate,
        toDate: r.toDate,
        fromTime: r.fromTime,
        toTime: r.toTime,
        shiftHours: r.shiftHours,
        monthsCount: r.monthsCount,
        seatNumber: r.seatNumber,
        lockerNumber: r.lockerNumber,
        totalAmount: r.amount,
        paymentMode: r.paymentMethod,
        libraryName: r.libraryName,
        libraryCode: r.libraryCode,
        libraryAddress: r.libraryAddress,
        libraryPhone: r.libraryPhone,
      };
      generateEnrollmentReceiptPdf(receiptData);
      toast.success(`Receipt for ${r.studentName} downloaded! 📄`);
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to generate PDF');
    }
  };

  const handleOpenEditDate = (r: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedForDateEdit(r);
    const raw = r.enrolledDate || r.fromDate || r.createdAt;
    if (raw) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        setNewEnrolledDate(`${yyyy}-${mm}-${dd}`);
      } else {
        setNewEnrolledDate('');
      }
    } else {
      setNewEnrolledDate('');
    }
    setDateModalOpen(true);
  };

  const handleSaveEnrolledDate = async () => {
    if (!selectedForDateEdit || !newEnrolledDate) {
      toast.error('Please select a valid enrollment date.');
      return;
    }

    setUpdatingDate(true);
    try {
      const res = await apiRequest(`/admin/students/${selectedForDateEdit.studentProfileId}/enrollment-date`, 'PATCH', {
        enrolledDate: newEnrolledDate,
      });

      if (res.success) {
        toast.success(`Enrollment date updated to ${formatDateDMY(newEnrolledDate)} (DD-MM-YYYY)! 🎉`);
        setDateModalOpen(false);
        setSelectedForDateEdit(null);
        fetchReceipts();
      } else {
        toast.error(res.error?.message || 'Failed to update enrollment date');
      }
    } catch (e: any) {
      toast.error(e.message || 'Error updating date');
    } finally {
      setUpdatingDate(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* HEADER ROW */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={28} style={{ color: '#4F46E5' }} /> Enrollment Receipts
          </h1>
          <p style={{ fontSize: '14px', color: '#64748B' }}>
            View official student enrollment receipts, download PDFs & manage enrollment dates
          </p>
        </div>

        <button
          className="btn btn-secondary"
          onClick={() => fetchReceipts()}
          disabled={loading}
          style={{ padding: '9px 16px', fontSize: '13px' }}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* METRIC CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ padding: '18px', borderLeft: '4px solid #4F46E5' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Enrolled Receipts</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{stats.totalCount}</div>
        </div>

        <div className="card" style={{ padding: '18px', borderLeft: '4px solid #16A34A' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Fees Received</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#16A34A', marginTop: '4px' }}>₹{stats.totalRevenue.toLocaleString()}</div>
        </div>

        <div className="card" style={{ padding: '18px', borderLeft: '4px solid #0284C7' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Reserved Seats Allocated</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#0284C7', marginTop: '4px' }}>{stats.withSeats}</div>
        </div>
      </div>

      {/* SEARCH FILTER */}
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '38px', fontSize: '14px' }}
              placeholder="Search by student name, phone number, ID card no, or receipt ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {search && (
            <button className="btn btn-secondary" onClick={() => setSearch('')} style={{ fontSize: '12px', padding: '8px 14px' }}>
              Clear
            </button>
          )}
        </div>
      </div>

      {/* RECEIPTS LIST / TABLE */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '14px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Student Details</th>
                <th style={{ padding: '14px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Date of Enrollment (DD-MM-YYYY)</th>
                <th style={{ padding: '14px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Shift & Amenities</th>
                <th style={{ padding: '14px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Fee & Payment Mode</th>
                <th style={{ padding: '14px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                    <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#4F46E5' }} />
                    Loading enrollment receipts...
                  </td>
                </tr>
              ) : filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '48px 24px', textAlign: 'center', color: '#64748B' }}>
                    <FileText size={40} style={{ color: '#CBD5E1', margin: '0 auto 10px' }} />
                    <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A' }}>No Enrollment Receipts Found</div>
                    <p style={{ fontSize: '13px', color: '#64748B', marginTop: '4px' }}>
                      {search ? 'No student matches your search query.' : 'Enroll your first student to generate receipts.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((r) => (
                  <tr
                    key={r.receiptId}
                    style={{ borderBottom: '1px solid #F1F5F9', transition: 'background-color 0.15s ease' }}
                    className="hover-table-row"
                  >
                    {/* STUDENT DETAILS */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '13px' }}>
                          {r.studentName ? r.studentName.slice(0, 2).toUpperCase() : <User size={16} />}
                        </div>
                        <div>
                          <strong style={{ fontSize: '14px', color: '#0F172A', display: 'block' }}>{r.studentName}</strong>
                          <span style={{ fontSize: '12px', color: '#64748B' }}>📞 {r.phone}</span>
                          <div style={{ fontSize: '11px', color: '#4F46E5', fontWeight: 700 }}>ID: {r.studentIdCardNo}</div>
                        </div>
                      </div>
                    </td>

                    {/* ENROLLMENT DATE (DD-MM-YYYY) WITH EDIT BUTTON */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', padding: '6px 10px', borderRadius: '8px' }}>
                        <Calendar size={14} style={{ color: '#4F46E5' }} />
                        <span style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A', letterSpacing: '0.02em' }}>
                          {formatDateDMY(r.enrolledDate)}
                        </span>
                        <button
                          type="button"
                          className="btn-icon"
                          title="Update Enrollment Date"
                          onClick={(e) => handleOpenEditDate(r, e)}
                          style={{ padding: '2px 4px', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex', alignItems: 'center' }}
                        >
                          <Edit3 size={13} style={{ color: '#4F46E5' }} />
                        </button>
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '4px' }}>
                        Receipt: {r.receiptId}
                      </div>
                    </td>

                    {/* SHIFT & AMENITIES */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>
                        ⏰ {r.fromTime && r.toTime ? `${r.fromTime} - ${r.toTime}` : 'Full Day'}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                        {formatDateDMY(r.fromDate)} → {formatDateDMY(r.toDate)}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                        {r.seatNumber && r.seatNumber !== 'None' && r.seatNumber !== 'Unreserved' && (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, backgroundColor: '#DCFCE7', color: '#166534', padding: '1px 6px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Armchair size={11} /> Seat {r.seatNumber}
                          </span>
                        )}
                        {r.lockerNumber && r.lockerNumber !== 'None' && (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, backgroundColor: '#E0F2FE', color: '#075985', padding: '1px 6px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Lock size={11} /> Locker {r.lockerNumber}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* FEE & PAYMENT MODE */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: '15px', fontWeight: 900, color: '#16A34A' }}>
                        ₹{Number(r.amount).toLocaleString()}
                      </div>
                      <span className="badge badge-info" style={{ fontSize: '10.5px', fontWeight: 800, marginTop: '4px' }}>
                        {r.paymentMethod ? r.paymentMethod.replace(/_/g, ' ') : 'CASH'}
                      </span>
                    </td>

                    {/* ACTIONS */}
                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          title="View Full Receipt"
                          onClick={() => handleOpenReceiptModal(r)}
                        >
                          <Eye size={14} /> View
                        </button>
                        <button
                          className="btn btn-primary"
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                          title="Download PDF"
                          onClick={(e) => handleDownloadPdf(r, e)}
                        >
                          <Download size={14} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FULL RECEIPT PREVIEW MODAL */}
      <ReceiptModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        receiptData={selectedReceipt}
      />

      {/* UPDATE ENROLLMENT DATE MODAL */}
      <Modal
        isOpen={dateModalOpen}
        onClose={() => setDateModalOpen(false)}
        title="📅 Update Student Enrollment Date"
      >
        {selectedForDateEdit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', padding: '14px', borderRadius: '10px' }}>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>{selectedForDateEdit.studentName}</div>
              <div style={{ fontSize: '12px', color: '#64748B' }}>Phone: {selectedForDateEdit.phone} • ID: {selectedForDateEdit.studentIdCardNo}</div>
              <div style={{ fontSize: '12px', color: '#4F46E5', marginTop: '4px', fontWeight: 700 }}>
                Current Enrolled Date: {formatDateDMY(selectedForDateEdit.enrolledDate)} (DD-MM-YYYY)
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">New Enrollment Date * (Format: DD-MM-YYYY)</label>
              <input
                type="date"
                className="form-input"
                value={newEnrolledDate}
                onChange={(e) => setNewEnrolledDate(e.target.value)}
                required
              />
              {newEnrolledDate && (
                <div style={{ fontSize: '12px', color: '#16A34A', fontWeight: 700, marginTop: '4px' }}>
                  Formatted: {formatDateDMY(newEnrolledDate)}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setDateModalOpen(false)}
                disabled={updatingDate}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={handleSaveEnrolledDate}
                disabled={updatingDate}
              >
                {updatingDate ? 'Updating...' : '💾 Save Enrolled Date'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
