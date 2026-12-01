import { useCallback, useState } from 'react';
import type { Attendee } from '../types';

export const useAttendeeModals = () => {
    const [paymentModalAttendee, setPaymentModalAttendee] = useState<Attendee | null>(null);
    const [paymentIsPaid, setPaymentIsPaid] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState('0');
    const [paymentType, setPaymentType] = useState('');
    const [paymentRemarks, setPaymentRemarks] = useState('');

    const [attendanceModalAttendee, setAttendanceModalAttendee] = useState<Attendee | null>(null);
    const [newAttendanceStatus, setNewAttendanceStatus] = useState(false);
    const [savingAttendance, setSavingAttendance] = useState(false);

    const [colorModalAttendee, setColorModalAttendee] = useState<Attendee | null>(null);
    const [familyColor, setFamilyColor] = useState('');

    const [addAttendeeModalOpen, setAddAttendeeModalOpen] = useState(false);
    const [addWalkInModalOpen, setAddWalkInModalOpen] = useState(false);
    const [importGuestsModalOpen, setImportGuestsModalOpen] = useState(false);

    const openPaymentModal = useCallback((attendee: Attendee) => {
        setPaymentModalAttendee(attendee);
        setPaymentIsPaid(attendee.is_paid);
        setPaymentAmount(String(attendee.amount_paid ?? '0'));
        setPaymentType(attendee.payment_type ?? '');
        setPaymentRemarks(attendee.payment_remarks ?? '');
    }, []);

    const closePaymentModal = useCallback(() => {
        setPaymentModalAttendee(null);
        setPaymentIsPaid(false);
        setPaymentAmount('0');
        setPaymentType('');
        setPaymentRemarks('');
    }, []);

    const openAttendanceModal = useCallback((attendee: Attendee) => {
        setAttendanceModalAttendee(attendee);
        setNewAttendanceStatus(attendee.is_attended);
    }, []);

    const closeAttendanceModal = useCallback(() => {
        setAttendanceModalAttendee(null);
        setNewAttendanceStatus(false);
    }, []);

    const openFamilyColorModal = useCallback((attendee: Attendee) => {
        setColorModalAttendee(attendee);
        setFamilyColor(String(attendee.assigned_values?.family_color ?? 'none'));
    }, []);

    const closeFamilyColorModal = useCallback(() => {
        setColorModalAttendee(null);
        setFamilyColor('');
    }, []);

    return {
        paymentModalAttendee,
        paymentIsPaid,
        paymentAmount,
        paymentType,
        paymentRemarks,
        setPaymentIsPaid,
        setPaymentAmount,
        setPaymentType,
        setPaymentRemarks,
        openPaymentModal,
        closePaymentModal,
        attendanceModalAttendee,
        newAttendanceStatus,
        savingAttendance,
        setNewAttendanceStatus,
        setSavingAttendance,
        openAttendanceModal,
        closeAttendanceModal,
        colorModalAttendee,
        familyColor,
        setFamilyColor,
        openFamilyColorModal,
        closeFamilyColorModal,
        addAttendeeModalOpen,
        setAddAttendeeModalOpen,
        addWalkInModalOpen,
        setAddWalkInModalOpen,
        importGuestsModalOpen,
        setImportGuestsModalOpen,
    };
};
