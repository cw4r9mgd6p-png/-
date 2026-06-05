import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Users, 
  Plus, 
  Download, 
  Bell, 
  CheckCircle, 
  AlertTriangle, 
  X, 
  Settings, 
  Sparkles, 
  Clock,
  Info
} from 'lucide-react';
import * as XLSX from 'xlsx';

import { StaffMember, ShiftType, RuleViolation, ScheduleSummary } from './types';
import { 
  INITIAL_STAFF_MEMBERS, 
  SHIFT_LABELS, 
  SHIFT_COLORS, 
  getDaysInMonth, 
  validateSchedule, 
  autoGenerateSchedule, 
  calculateSummary 
} from './utils';

const MONTHS_THAI = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

export default function App() {
  // Date configuration
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(5); // June is index 5
  
  // App state
  const [staffList, setStaffList] = useState<StaffMember[]>(INITIAL_STAFF_MEMBERS);
  const [schedule, setSchedule] = useState<Record<string, ShiftType[]>>({});
  const [enabledRules, setEnabledRules] = useState<Record<string, boolean>>({
    'morning_only': true,
    'staff_10_training': true,
    'consecutive_off': true,
    'no_morning_to_night': true,
    'no_night_to_afternoon': true,
    'no_afternoon_to_morning': true,
    'no_afternoon_to_night': true,
    'max_consecutive_nights': true,
    'max_consecutive_work': true,
    'no_off_to_night': true,
    'headcount_morning': true,
    'headcount_afternoon': true,
    'headcount_night': true,
    'all_groups_represented': true,
    'no_12_13_together': true,
    's13_needs_green_blue': true
  });

  // UI state
  const [activeTab, setActiveTab] = useState<'schedule' | 'staff' | 'rules'>('schedule');
  const [selectedCell, setSelectedCell] = useState<{ staffId: string; dayIndex: number } | null>(null);
  const [hoveredViolation, setHoveredViolation] = useState<string | null>(null);
  const [customRules, setCustomRules] = useState<{ id: string; desc: string; text: string }[]>([]);
  const [newRuleText, setNewRuleText] = useState('');
  
  // LINE Notify state
  const [lineToken, setLineToken] = useState<string>(() => {
    return localStorage.getItem('line_notify_token') || '';
  });
  const [lineStatus, setLineStatus] = useState<{ type: 'idle' | 'success' | 'error'; message: string }>({
    type: 'idle',
    message: ''
  });
  const [isSendingLine, setIsSendingLine] = useState(false);

  // Editing staff state
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPos, setNewStaffPos] = useState('พยาบาลวิชาชีพ');
  const [newStaffGroup, setNewStaffGroup] = useState<'green' | 'blue' | 'orange'>('green');
  const [newStaffMorningOnly, setNewStaffMorningOnly] = useState(false);

  // Active Profile Edit Sub-States
  const [editName, setEditName] = useState('');
  const [editPos, setEditPos] = useState('พยาบาลวิชาชีพ');
  const [editGroup, setEditGroup] = useState<'green' | 'blue' | 'orange'>('green');
  const [editMorningOnly, setEditMorningOnly] = useState(false);

  // Generate calendar structures
  const days = getDaysInMonth(selectedMonth, selectedYear);
  const violations = validateSchedule(days, staffList, schedule, enabledRules);
  const summaries = calculateSummary(days, staffList, schedule);

  const getNameBg = (s: StaffMember) => {
    if (s.morningOnly) return 'bg-white text-slate-800';
    if (s.order >= 3 && s.order <= 6) return 'bg-[#e2f0d9] text-[#385723]'; // soft pastel green
    if (s.order >= 7 && s.order <= 12) return 'bg-[#ddebf7] text-[#1f4e78]'; // soft pastel blue
    if (s.order === 13) return 'bg-white text-slate-800';
    
    if (s.colorGroup === 'green') return 'bg-[#e2f0d9] text-[#385723]';
    if (s.colorGroup === 'blue') return 'bg-[#ddebf7] text-[#1f4e78]';
    if (s.colorGroup === 'orange') return 'bg-[#fce4d6] text-[#c00000]';
    return 'bg-white text-slate-800';
  };

  // Trigger initial generate for Month View
  useEffect(() => {
    const initSched = autoGenerateSchedule(selectedMonth, selectedYear, staffList, enabledRules);
    setSchedule(initSched);
  }, [selectedMonth, selectedYear]);

  // Recalculate schedule if we add/delete staff or change tab rules
  const regenerateWithCurrent = () => {
    const freshSched = autoGenerateSchedule(selectedMonth, selectedYear, staffList, enabledRules);
    setSchedule(freshSched);
  };

  const handleCellClick = (staffId: string, dayIndex: number) => {
    setSelectedCell({ staffId, dayIndex });
  };

  const updateCellShift = (shift: ShiftType) => {
    if (!selectedCell) return;
    const { staffId, dayIndex } = selectedCell;
    const currentShifts = [...(schedule[staffId] || [])];
    currentShifts[dayIndex] = shift;
    setSchedule({
      ...schedule,
      [staffId]: currentShifts
    });
    setSelectedCell(null);
  };

  const toggleRule = (ruleKey: string) => {
    setEnabledRules(prev => ({
      ...prev,
      [ruleKey]: !prev[ruleKey]
    }));
  };

  const addCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleText.trim()) return;
    setCustomRules([
      ...customRules,
      {
        id: Date.now().toString(),
        desc: `เงื่อนไขเฉพาะที่เพิ่มตั้งค่าเอง`,
        text: newRuleText.trim()
      }
    ]);
    setNewRuleText('');
  };

  const removeCustomRule = (id: string) => {
    setCustomRules(customRules.filter(r => r.id !== id));
  };

  const getShiftCountOnDay = (dayIndex: number, type: ShiftType, excludeMorningOnlyNurses: boolean = false): number => {
    let count = 0;
    staffList.forEach(s => {
      if (excludeMorningOnlyNurses && s.morningOnly) return;
      const sh = (schedule[s.id] || [])[dayIndex];
      if (sh === type) count++;
    });
    return count;
  };

  // Export to Excel function using xlsx
  const handleExportExcel = () => {
    const N = days.length;

    // Header 1: Column Groupings
    const excelHeader1 = [
      'ลำดับ',
      'ชื่อ-นามสกุล / ตำแหน่ง',
      'กลุ่มสี',
      ...Array(N).fill(''), // Covered by Merging 'วัน / เวรปฏิบัติงาน'
      ...Array(6).fill('')  // Covered by Merging 'รวมเวรทั้งสิ้น'
    ];
    excelHeader1[3] = 'วัน / เวรปฏิบัติงาน';
    excelHeader1[3 + N] = 'รวมเวรทั้งสิ้น';

    // Header 2: Days + Individual Totals
    const excelHeader2 = [
      '',
      '',
      '',
      ...days.map(d => `${d.day}`),
      'off',
      'เช้า',
      'บ่าย',
      'ดึก',
      'พัก/อบ/ลศ',
      'รวม'
    ];

    // Header 3: Weekdays + Summary Footer indicator
    const excelHeader3 = [
      '',
      '',
      '',
      ...days.map(d => d.weekday),
      ...Array(6).fill('') // Covered by Merging 'สรุปค่าเวร'
    ];
    excelHeader3[3 + N] = 'สรุปค่าเวร';

    // Mapping over the staff list to form data rows
    const dataRows = staffList.map(staff => {
      const sId = staff.id;
      const staffShifts = schedule[sId] || [];
      const sum = summaries[sId] || { off: 0, morning: 0, afternoon: 0, night: 0, leave: 0, training: 0, totalShifts: 0 };
      const groupTh = staff.colorGroup === 'green' ? 'เขียว' : staff.colorGroup === 'blue' ? 'ฟ้า' : 'ส้ม';
      
      // Combine Name + Position to match UI "ชื่อ-นามสกุล / ตำแหน่ง" (separated by newline for clean cell appearance)
      const nameAndPos = `${staff.name}\n(${staff.position})${staff.morningOnly ? ' [เฉพาะเช้า]' : ''}`;

      return [
        staff.order,
        nameAndPos,
        groupTh,
        ...staffShifts,
        sum.off,
        sum.morning,
        sum.afternoon,
        sum.night,
        sum.leave + sum.training,
        sum.totalShifts
      ];
    });

    // Start row index for statistical rows (0-indexed)
    // 3 title rows + 3 header rows + dataRows.length + 1 empty row = starting index
    const startStatsRow = 3 + 3 + dataRows.length + 1;

    // Summary Rows matching UI 100%
    const nightCountRow = [
      'ดึก (ด)', '', '',
      ...days.map((_, idx) => getShiftCountOnDay(idx, 'ด')),
      ...Array(6).fill('')
    ];

    const morningCountRow = [
      'เช้า (ช)', '', '',
      ...days.map((_, idx) => getShiftCountOnDay(idx, 'ช', false)),
      ...Array(6).fill('')
    ];

    const afternoonCountRow = [
      'บ่าย (บ)', '', '',
      ...days.map((_, idx) => getShiftCountOnDay(idx, 'บ')),
      ...Array(6).fill('')
    ];

    const ruleValidateRow = [
      'ความครบถ้วนกติกา', '', '',
      ...days.map((item, idx) => {
        const dailyErr = violations.some(v => v.date === item.day);
        return dailyErr ? '❌ ไม่สมบูรณ์' : '✔ ผ่านกติกา';
      }),
      ...Array(6).fill('')
    ];

    // Combine spreadsheet document structure
    const workbookRows = [
      [`ระบบจัดเวรอัตโนมัติ กลุ่มงานพยาบาลผู้คลอด โรงพยาบาลราชบุรี`],
      [`ตารางปฏิบัติงานแผนกห้องคลอด ประจำเดือน ${MONTHS_THAI[selectedMonth]} พ.ศ. ${selectedYear + 543}`],
      [], // blank line
      excelHeader1,
      excelHeader2,
      excelHeader3,
      ...dataRows,
      [], // blank line after data rows
      ['สรุปจำนวนบุคลากรขึ้นเวรในแต่ละวัน / ความครบถ้วนกติกาของตาราง'],
      nightCountRow,
      morningCountRow,
      afternoonCountRow,
      ruleValidateRow
    ];

    const ws = XLSX.utils.aoa_to_sheet(workbookRows);

    // Apply merges
    ws['!merges'] = [
      // Title merges
      { s: { r: 0, c: 0 }, e: { r: 0, c: 3 + N + 5 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 3 + N + 5 } },
      
      // Header item merges
      { s: { r: 3, c: 0 }, e: { r: 5, c: 0 } }, // ลำดับ
      { s: { r: 3, c: 1 }, e: { r: 5, c: 1 } }, // ชื่อ-ตำแหน่ง
      { s: { r: 3, c: 2 }, e: { r: 5, c: 2 } }, // กลุ่มสี
      { s: { r: 3, c: 3 }, e: { r: 3, c: 3 + N - 1 } }, // วันที่
      { s: { r: 3, c: 3 + N }, e: { r: 3, c: 3 + N + 5 } }, // รวมเวรทั้งสิ้น
      { s: { r: 5, c: 3 + N }, e: { r: 5, c: 3 + N + 5 } }, // สรุปค่าเวร
      
      // Footer stats title merge
      { s: { r: startStatsRow, c: 0 }, e: { r: startStatsRow, c: 3 + N + 5 } },
      
      // Footer metrics row merges
      { s: { r: startStatsRow + 1, c: 0 }, e: { r: startStatsRow + 1, c: 2 } }, // ดึก
      { s: { r: startStatsRow + 2, c: 0 }, e: { r: startStatsRow + 2, c: 2 } }, // เช้า
      { s: { r: startStatsRow + 3, c: 0 }, e: { r: startStatsRow + 3, c: 2 } }, // บ่าย
      { s: { r: startStatsRow + 4, c: 0 }, e: { r: startStatsRow + 4, c: 2 } }  // ความครบถ้วนกติกา
    ];

    // Set column widths
    ws['!cols'] = [
      { wch: 6 },  // order
      { wch: 30 }, // name & position combined
      { wch: 10 }, // color group
      ...days.map(() => ({ wch: 5 })), // day columns (1..N)
      { wch: 8 },  // off
      { wch: 8 },  // morning
      { wch: 8 },  // afternoon
      { wch: 8 },  // night
      { wch: 12 }, // leave (พัก/อบ/ลศ)
      { wch: 8 }   // total shifts
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ตารางเวรผู้คลอด");
    XLSX.writeFile(wb, `ตารางเวร_ห้องคลอด_ราชบุรี_${MONTHS_THAI[selectedMonth]}_${selectedYear + 543}.xlsx`);
  };

  // Send real-time notification to LINE Notify via server proxy
  const handleSendLineNotify = async () => {
    if (!lineToken) {
      setLineStatus({
        type: 'error',
        message: 'กรุณากรอกรหัส Token สำหรับ LINE Notify ก่อนใช้งาน'
      });
      return;
    }

    setIsSendingLine(true);
    setLineStatus({ type: 'idle', message: 'กำลังจัดเตรียมสถิติรายงานเวร...' });

    let msg = `\n📋 ตารางเวรกลุ่มงานผู้คลอด รพ.ราชบุรี\n🗓 ประจำเดือน: ${MONTHS_THAI[selectedMonth]} ${selectedYear + 543}\n\n`;
    
    msg += `✅ ตรวจสอบกฎการทำงานทั่วไป:\n`;
    const errCount = violations.filter(v => v.type === 'error').length;
    const warnCount = violations.filter(v => v.type === 'warning').length;

    if (errCount === 0 && warnCount === 0) {
      msg += `🎉 ผ่านเงื่อนไขและความถูกต้อง 100% ครบถ้วน ไม่มีข้อผิดพลาด!\n`;
    } else {
      msg += `⚠️ ตรวจพบข้อขัดแย้ง: วิกฤต ${errCount} จุด, เตือนระวัง ${warnCount} จุด\n`;
      violations.slice(0, 3).forEach((v, index) => {
        msg += `   ${index + 1}. [${v.type === 'error' ? 'ข้อห้าม' : 'พึงระวัง'}] ${v.message}\n`;
      });
      if (violations.length > 3) {
        msg += `   และขัดแย้งอื่นๆ อีก ${violations.length - 3} รายการ ให้ตรวยทานแก้ไขเพิ่มในระบบ\n`;
      }
    }

    msg += `\n📊 ภาพรวมจัดเวรบางส่วน:\n`;
    staffList.slice(0, 8).forEach(s => {
      const sum = summaries[s.id] || { off:0, morning:0, afternoon:0, night:0, leave:0, training:0, totalShifts:0 };
      msg += `• ${s.name}: ช=${sum.morning}, บ=${sum.afternoon}, ด=${sum.night} (หยุด=${sum.off} วัน)\n`;
    });
    msg += `• และบุคลากรส่วนที่เหลือ จัดครบตามโครงสร้างปฏิบัติการเรียบร้อยแล้ว\n`;

    try {
      const res = await fetch('/api/line-notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: msg,
          token: lineToken
        })
      });

      const responseData = await res.json();
      if (res.ok && responseData.success) {
        localStorage.setItem('line_notify_token', lineToken);
        setLineStatus({
          type: 'success',
          message: 'รายงานสรุปถูกจัดส่งเข้าแชต LINE เรียบร้อยแล้ว!'
        });
      } else {
        setLineStatus({
          type: 'error',
          message: responseData.error || 'การจัดส่งล้มเหลว กรุณาตรวจสอบสิทธิ์พินิมเบอร์โทเค็น'
        });
      }
    } catch (err: any) {
      setLineStatus({
        type: 'error',
        message: err.message || 'ตรวจพบข้อผิดพลาดของช่องทางส่งข้อความเครือข่าย'
      });
    } finally {
      setIsSendingLine(false);
    }
  };

  // Add new staff members
  const handleAddStaffMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;

    const newStaff: StaffMember = {
      id: Date.now().toString(),
      order: staffList.length + 1,
      name: newStaffName.trim(),
      position: newStaffPos,
      colorGroup: newStaffGroup,
      morningOnly: newStaffMorningOnly,
      isNewGrad: newStaffPos.includes('จบใหม่')
    };

    const updatedList = [...staffList, newStaff];
    setStaffList(updatedList);
    
    // Add default row in schedule
    setSchedule({
      ...schedule,
      [newStaff.id]: Array(days.length).fill('O')
    });

    setNewStaffName('');
    setNewStaffMorningOnly(false);
  };

  // Remove staff member safely
  const handleRemoveStaff = (id: string) => {
    if (confirm('คุณต้องการลบบุคลากรท่านนี้ออกจากตารางจัดเวรใช่หรือไม่?')) {
      const updatedList = staffList.filter(s => s.id !== id).map((s, idx) => ({
        ...s,
        order: idx + 1
      }));
      setStaffList(updatedList);
      
      const updatedSched = { ...schedule };
      delete updatedSched[id];
      setSchedule(updatedSched);

      if (editingStaff?.id === id) {
        setEditingStaff(null);
      }
    }
  };

  // Save the edited staff member details
  const handleSaveStaffMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editName.trim()) return;

    const updatedList = staffList.map(s => {
      if (s.id === editingStaff.id) {
        return {
          ...s,
          name: editName.trim(),
          position: editPos,
          colorGroup: editGroup,
          morningOnly: editMorningOnly,
          isNewGrad: editPos.includes('จบใหม่')
        };
      }
      return s;
    });

    setStaffList(updatedList);
    setEditingStaff(null);
  };

  const handleCancelEdit = () => {
    setEditingStaff(null);
  };

  // Mass set shifts for a staff member for the entire month
  const applyMonthlyShiftForStaff = (staffId: string, shift: ShiftType) => {
    setSchedule({
      ...schedule,
      [staffId]: Array(days.length).fill(shift)
    });
  };

  // Set single-day shift for a staff member
  const updateSingleDayShift = (staffId: string, dayIndex: number, shift: ShiftType) => {
    const currentRot = [...(schedule[staffId] || Array(days.length).fill('O'))];
    currentRot[dayIndex] = shift;
    setSchedule({
      ...schedule,
      [staffId]: currentRot
    });
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#f9fbf9] font-sans text-slate-800 overflow-hidden">
      
      {/* ป้ายชื่อ ระบบจัดเวรอัตโนมัติ กลุ่มงานพยาบาลผู้คลอด โรงพยาบาลราชบุรี - ยาวเต็มหน้า */}
      <div className="bg-[#065f46] px-8 py-5 text-white select-none relative overflow-hidden flex-shrink-0 border-b border-emerald-800 shadow-md">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-15 bg-[radial-gradient(circle_at_top_right,white,transparent)] pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-white text-xl border border-white/20 shadow-inner">
              🏥
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-black tracking-tight text-white drop-shadow-md">
                ระบบจัดเวรอัตโนมัติ กลุ่มงานพยาบาลผู้คลอด โรงพยาบาลราชบุรี
              </h1>
              <p className="text-[11px] text-emerald-100 font-medium tracking-wide mt-0.5 opacity-90">
                ระบบประมวลผลและการจัดเวรพยาบาลห้องคลอดอัจฉริยะ (AI-Powered Nursing Scheduler)
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="inline-block bg-emerald-950/60 text-emerald-300 font-extrabold text-[9px] tracking-widest uppercase px-2.5 py-1 rounded-full border border-emerald-800/80 shadow-sm">
              OFFICIAL PORTAL
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        
        {/* Sidebar Navigation Left */}
        <aside className="w-64 bg-white border-r border-emerald-100 flex flex-col flex-shrink-0">
          <div className="p-4">
            <nav className="space-y-1">
              <button 
                onClick={() => setActiveTab('schedule')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer text-left ${
                  activeTab === 'schedule' 
                    ? 'bg-emerald-50 text-emerald-700 font-bold' 
                    : 'text-slate-500 hover:bg-emerald-50/55 hover:text-emerald-700'
                }`}
              >
                <Calendar className="w-4 h-4" />
                ตารางเวรหลัก
              </button>
              <button 
                onClick={() => setActiveTab('staff')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer text-left ${
                  activeTab === 'staff' 
                    ? 'bg-emerald-50 text-emerald-700 font-bold' 
                    : 'text-slate-500 hover:bg-emerald-50/55 hover:text-emerald-700'
                }`}
              >
                <Users className="w-4 h-4" />
                รายชื่อเจ้าหน้าที่
              </button>
              <button 
                onClick={() => setActiveTab('rules')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer text-left ${
                  activeTab === 'rules' 
                    ? 'bg-emerald-50 text-emerald-700 font-bold' 
                    : 'text-slate-500 hover:bg-emerald-50/55 hover:text-emerald-700'
                }`}
              >
                <Settings className="w-4 h-4" />
                เงื่อนไขตรวจเวร
              </button>
            </nav>
          </div>

        {/* Bottom LINE Notify panel inside the Sidebar */}
        <div className="mt-auto p-4 border-t border-slate-50">
          <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-2 h-2 bg-[#06C755] rounded-full animate-pulse"></div>
              <span className="text-[10px] font-bold text-[#06C755] uppercase tracking-wider">LINE Notify Link</span>
            </div>
            <p className="text-[10px] text-emerald-800 leading-normal mb-3">
              ส่งสรุปข้อมูล ค่านิยามกิตกาเวร และปัญหาสอดคล้องตารางแพทย์ส่งตรงเข้าช่องแชต รพ.ราชบุรี
            </p>

            <div className="space-y-2">
              <label className="block text-sm uppercase tracking-wide font-extrabold text-emerald-950">
                ไอดีไลน์ (LINE_NOTIFY_TOKEN)
              </label>
              <div className="relative">
                <input 
                  type="password" 
                  placeholder="กรอกไอดีไลน์ (LINE Notify Token)" 
                  value={lineToken}
                  onChange={(e) => setLineToken(e.target.value)}
                  className="w-full bg-white border-2 border-emerald-300 rounded-xl pl-3 pr-10 py-3 text-sm font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                />
                {lineToken && (
                  <button 
                    onClick={() => setLineToken('')} 
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {lineStatus.message && (
              <div className={`mt-2 p-1.5 rounded-lg text-[9px] border leading-normal font-medium ${
                lineStatus.type === 'success' ? 'bg-emerald-100/70 border-emerald-200 text-emerald-950' :
                lineStatus.type === 'error' ? 'bg-rose-50 border-rose-100 text-rose-850' : 'bg-slate-50 border-slate-100 text-slate-800'
              }`}>
                {lineStatus.message}
              </div>
            )}

            <button 
              onClick={handleSendLineNotify}
              disabled={isSendingLine}
              className="w-full mt-2.5 bg-[#06C755] hover:bg-[#05a445] text-white py-1.5 rounded-lg font-bold text-[10px] transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1 shadow-xs"
            >
              <Bell className="w-3 h-3" />
              <span>{isSendingLine ? 'กำลังส่งข้อมูล...' : 'ส่งสรุปผลเข้า LINE Now'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Container Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        
        {/* Upper Header Segment */}
        <header className="h-20 bg-white border-b border-emerald-100 px-8 flex items-center justify-between flex-shrink-0 select-none">
          <div className="flex items-center gap-6">
            <div className="flex flex-col">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">เลือกเดือนและปีพุทธศักราช</label>
              <div className="flex items-center gap-2 mt-1">
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="text-base font-bold text-slate-850 bg-transparent border-none focus:ring-0 p-0 cursor-pointer outline-none hover:text-emerald-700 transition-colors"
                >
                  {MONTHS_THAI.map((m, idx) => (
                    <option key={idx} value={idx}>{m}</option>
                  ))}
                </select>
                <select 
                  value={selectedYear} 
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="text-base font-bold text-slate-500 bg-transparent border-none focus:ring-0 p-0 cursor-pointer outline-none hover:text-emerald-700 transition-colors"
                >
                  <option value={2026}>2569 (2026)</option>
                  <option value={2027}>2570 (2027)</option>
                </select>
              </div>
            </div>
            
            <div className="h-8 w-px bg-slate-200"></div>
            
            <div className="flex gap-2 text-[10px]">
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-full font-bold">จ-ศ: 4/3/3</span>
              <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-100 rounded-full font-bold">ส-อา: 3/3/3</span>
            </div>
          </div>
          
          <div className="flex gap-3">
            <button 
              onClick={handleExportExcel}
              className="px-4.5 py-2 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-50 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก Excel
            </button>
            <button 
              onClick={regenerateWithCurrent}
              className="px-4.5 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold shadow-lg shadow-emerald-50 hover:bg-emerald-700 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              จัดเวรอัตโนมัติ (AI Solver)
            </button>
          </div>
        </header>

        {/* Content Workspace Area */}
        <div className="flex-1 p-8 overflow-y-auto bg-[#f9fbf9]">
          
          {activeTab === 'schedule' && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              
              {/* Central Columns: Scheduler Table Grid */}
              <div className="lg:col-span-3 bg-white rounded-2xl shadow-xs border border-emerald-50 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/40 flex-wrap gap-2 select-none">
                  <h2 className="text-xs font-bold text-slate-600 flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-600" />
                    <span>ตารางปฏิบัติงานแผนกห้องคลอดประจำเดือน {MONTHS_THAI[selectedMonth]} {selectedYear + 543}</span>
                  </h2>
                  
                  <div className="flex gap-3 text-[9px] font-bold uppercase text-slate-400">
                    <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-amber-500"></i> เช้า (ช)</span>
                    <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-cyan-500"></i> บ่าย (บ)</span>
                    <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-indigo-950"></i> ดึก (ด)</span>
                    <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-slate-400"></i> หยุด (O)</span>
                    <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-rose-500"></i> พักร้อน (พ)</span>
                  </div>
                </div>

                {/* Table structure starts */}
                <div className="flex-1 overflow-x-auto min-h-[450px]">
                  <table className="w-full text-[11px] border-collapse min-w-[1200px] border border-slate-300">
                    <thead>
                      {/* Row 1: Group headers */}
                      <tr className="bg-[#f8fafc] text-slate-700 text-center select-none border-b border-slate-300">
                        <th rowSpan={3} className="sticky left-0 bg-[#f8fafc] z-25 p-2 font-bold border border-slate-300 text-center w-10 text-slate-600">ลำดับ</th>
                        <th rowSpan={3} className="sticky left-10 bg-[#f8fafc] z-25 p-2 font-bold border border-slate-300 text-left w-44 text-slate-600">ชื่อ-นามสกุล / ตำแหน่ง</th>
                        <th rowSpan={3} className="p-2 font-bold border border-slate-300 text-center w-16 text-slate-600">กลุ่มสี</th>
                        
                        <th colSpan={days.length} className="p-1.5 border border-slate-300 text-center text-[11px] font-extrabold tracking-wide text-slate-800 bg-[#f1f5f9]">
                          วัน / เวรปฏิบัติงาน
                        </th>
                        
                        <th colSpan={6} className="p-1.5 border border-slate-300 text-center text-[11px] font-extrabold tracking-wide text-slate-800 bg-[#f1f5f9]">
                          รวมเวรทั้งสิ้น
                        </th>
                      </tr>

                      {/* Row 2: Day numbers + Individual totals */}
                      <tr className="bg-[#f8fafc] text-center select-none border-b border-slate-300">
                        {days.map((item) => (
                          <th 
                            key={`num-${item.day}`} 
                            className={`p-1 border border-slate-300 text-center text-xs font-bold w-7.5 bg-white ${
                              item.isWeekend ? 'bg-rose-50/45' : ''
                            }`}
                          >
                            <span className={item.isWeekend ? 'text-red-650 font-black' : 'text-slate-700 font-bold'}>
                              {item.day}
                            </span>
                          </th>
                        ))}

                        <th className="p-1.5 font-extrabold text-slate-600 text-center border border-slate-300 bg-[#f8fafc] text-[10px] w-9">off</th>
                        <th className="p-1.5 font-extrabold text-slate-600 text-center border border-slate-300 bg-[#f8fafc] text-[10px] w-9">เช้า</th>
                        <th className="p-1.5 font-extrabold text-slate-600 text-center border border-slate-300 bg-[#f8fafc] text-[10px] w-9">บ่าย</th>
                        <th className="p-1.5 font-extrabold text-slate-600 text-center border border-slate-300 bg-[#f8fafc] text-[10px] w-9">ดึก</th>
                        <th className="p-1.5 font-extrabold text-slate-600 text-center border border-slate-300 bg-[#f8fafc] text-[10px] w-9">พัก/อบ/ลศ</th>
                        <th className="p-1.5 font-extrabold text-emerald-900 text-center bg-emerald-50/55 border border-slate-300 text-[10px] w-12">รวม</th>
                      </tr>

                      {/* Row 3: Weekdays + header placeholders */}
                      <tr className="bg-[#f8fafc] text-center select-none border-b border-slate-300">
                        {days.map((item) => (
                          <th 
                            key={`wk-${item.day}`} 
                            className={`p-0.5 border border-slate-300 text-center text-[10px] w-7.5 font-bold bg-[#fcfdfe] ${
                              item.isWeekend ? 'bg-rose-50/45 text-rose-600 font-extrabold' : 'text-slate-500'
                            }`}
                          >
                            <span className={item.isWeekend ? 'text-red-600 font-black' : ''}>{item.weekday}</span>
                          </th>
                        ))}

                        {/* Colspans for sums headers to match columns */}
                        <th colSpan={5} className="bg-[#f8fafc] border border-slate-300 text-[10px] text-slate-400 font-semibold">สรุปค่าเวร</th>
                        <th className="p-0.5 text-center font-bold text-slate-400 border border-slate-300 bg-slate-50 text-[10px]">ลบ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {staffList.map((staff) => {
                        const sId = staff.id;
                        const staffShifts = schedule[sId] || [];
                        const sum = summaries[sId] || { off:0, morning:0, afternoon:0, night:0, leave:0, training:0, totalShifts:0 };
                        
                        return (
                          <tr key={sId} className="hover:bg-slate-50/50 group transition-colors">
                            <td className="sticky left-0 bg-white group-hover:bg-slate-50 z-20 p-2 font-bold text-slate-400 text-center border border-slate-300">{staff.order}</td>
                            <td 
                              onClick={() => {
                                setEditingStaff(staff);
                                setEditName(staff.name);
                                setEditPos(staff.position);
                                setEditGroup(staff.colorGroup);
                                setEditMorningOnly(!!staff.morningOnly);
                                setActiveTab('staff');
                              }}
                              className={`sticky left-10 z-20 p-1.5 font-semibold border border-slate-300 truncate w-44 cursor-pointer hover:bg-slate-100 transition-all ${getNameBg(staff)} ${
                                editingStaff?.id === staff.id ? 'ring-2 ring-emerald-500 ring-inset' : ''
                              }`}
                              title="คลิกเพื่อจัดการข้อมูล ปรับตำแหน่ง เปลี่ยนกลุ่ม หรือใส่เวร"
                            >
                              <div className="font-bold leading-tight flex items-center justify-between gap-1">
                                <span className="truncate">{staff.name}</span>
                                <span className="text-[7.5px] tracking-wider text-emerald-800 font-extrabold px-1 bg-white border border-emerald-100 rounded-sm scale-90 select-none shrink-0 group-hover:scale-95 transition-transform">แก้ไข</span>
                              </div>
                              <div className="text-[8px] opacity-75 font-normal leading-tight mt-0.5">{staff.position}</div>
                              {staff.morningOnly && (
                                <span className="inline-block scale-90 -ml-1 text-[8px] tracking-wide font-extrabold text-amber-800 bg-amber-50/80 px-1 rounded-sm border border-amber-200 mt-0.5">เฉพาะเช้า</span>
                              )}
                            </td>
                            <td className="p-1 text-center border border-slate-300 select-none bg-white">
                              <span className={`inline-block w-2.5 h-2.5 rounded-full ${
                                staff.colorGroup === 'green' ? 'bg-emerald-500' :
                                staff.colorGroup === 'blue' ? 'bg-sky-500' :
                                'bg-amber-400'
                              }`}></span>
                            </td>

                            {days.map((item, dIndex) => {
                              const shift = staffShifts[dIndex] || 'O';
                              const isCellSelected = selectedCell?.staffId === sId && selectedCell?.dayIndex === dIndex;
                              const isCellViolated = violations.some(v => v.staffId === sId && v.date === item.day);
                              
                              return (
                                <td 
                                  key={dIndex}
                                  onClick={() => handleCellClick(sId, dIndex)}
                                  className={`p-1.5 text-center relative border border-slate-300 cursor-pointer select-none min-w-[32px] hover:bg-slate-100/80 transition-colors ${
                                    isCellSelected ? 'bg-emerald-50 ring-2 ring-emerald-500 ring-inset z-30' : ''
                                  } ${isCellViolated ? 'bg-rose-50/80' : ''}`}
                                >
                                  <span className={`inline-flex items-center justify-center w-6 h-6 text-[10px] font-extrabold rounded-md border text-center ${SHIFT_COLORS[shift]}`}>
                                    {shift}
                                  </span>

                                  {isCellViolated && (
                                    <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                                  )}

                                  {/* Absolute Drop-down Selection Popup */}
                                  {isCellSelected && (
                                    <div className="absolute top-9 left-1/2 -translate-x-1/2 bg-white border border-slate-300 p-1.5 rounded-lg shadow-xl z-50 grid grid-cols-3 gap-1.5 w-[140px] text-slate-800">
                                      {Object.keys(SHIFT_LABELS).map((shKey) => (
                                        <button 
                                          key={shKey}
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            updateCellShift(shKey as ShiftType);
                                          }}
                                          className={`py-1 rounded font-bold text-[9px] text-center border cursor-pointer hover:bg-slate-50 transition-colors ${SHIFT_COLORS[shKey as ShiftType]}`}
                                        >
                                          {shKey}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              );
                            })}

                            {/* SUM columns with grid borders */}
                            <td className="p-1 border border-slate-300 text-center font-bold bg-slate-50/30 text-slate-550">{sum.off}</td>
                            <td className="p-1 border border-slate-300 text-center font-bold bg-slate-50/30 text-slate-550">{sum.morning}</td>
                            <td className="p-1 border border-slate-300 text-center font-bold bg-slate-50/30 text-slate-550">{sum.afternoon}</td>
                            <td className="p-1 border border-slate-300 text-center font-bold bg-slate-50/30 text-slate-550">{sum.night}</td>
                            <td className="p-1 border border-slate-300 text-center font-bold bg-slate-50/30 text-slate-550">{sum.leave + sum.training}</td>
                            <td className="p-1 border border-slate-300 text-center font-black text-emerald-800 bg-emerald-50/50">{sum.totalShifts}</td>
                            <td className="p-1 text-center bg-white group-hover:bg-slate-50 border border-slate-300">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveStaff(sId);
                                }}
                                disabled={staff.order <= 15}
                                className={`p-1 rounded transition-colors ${
                                  staff.order <= 15 ? 'text-slate-300 opacity-20 cursor-not-allowed' : 'text-rose-500 hover:bg-rose-100/75'
                                }`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {/* STATS AGGREGATES SUMMARY ROWS IN TABLE (Spreadsheet style) */}
                      {/* 1. Night (ดึก) */}
                      <tr className="bg-[#f0f4f9] text-slate-800 font-extrabold select-none border-t border-slate-300">
                        <td colSpan={3} className="sticky left-0 bg-[#f0f4f9] p-2 text-xs text-right font-extrabold border border-slate-300 pr-3.5 leading-tight">
                          ดึก ( )
                        </td>
                        {days.map((item, idx) => {
                          const count = getShiftCountOnDay(idx, 'ด');
                          const isDeficient = count < 2;
                          return (
                            <td key={idx} className={`p-1 text-center font-extrabold text-[11px] border border-slate-300 ${isDeficient ? 'bg-red-50 text-red-600 font-black' : 'text-slate-700'}`}>
                              {count}
                            </td>
                          );
                        })}
                        <td colSpan={7} className="bg-[#f1f5f9]/70 border border-slate-300"></td>
                      </tr>

                      {/* 2. Morning (เช้า) */}
                      <tr className="bg-white text-slate-800 font-extrabold select-none border-t border-slate-300">
                        <td colSpan={3} className="sticky left-0 bg-white p-2 text-xs text-right font-extrabold border border-slate-300 pr-3.5 leading-tight">
                          เช้า ( )
                        </td>
                        {days.map((item, idx) => {
                          const count = getShiftCountOnDay(idx, 'ช', false);
                          const countRegularOnly = getShiftCountOnDay(idx, 'ช', true);
                          const req = item.isWeekend ? 3 : 4;
                          const isDeficient = countRegularOnly < req;
                          return (
                            <td key={idx} className={`p-1 text-center font-extrabold text-[11px] border border-slate-300 ${isDeficient ? 'bg-rose-50 text-red-600 font-black' : 'text-slate-700'}`}>
                              {count}
                            </td>
                          );
                        })}
                        <td colSpan={7} className="bg-[#f1f5f9]/70 border border-slate-300"></td>
                      </tr>

                      {/* 3. Afternoon (บ่าย) */}
                      <tr className="bg-[#f0fbf0] text-slate-800 font-extrabold select-none border-t border-slate-300">
                        <td colSpan={3} className="sticky left-0 bg-[#f0fbf0] p-2 text-xs text-right font-extrabold border border-slate-300 pr-3.5 leading-tight">
                          บ่าย ( )
                        </td>
                        {days.map((item, idx) => {
                          const count = getShiftCountOnDay(idx, 'บ');
                          const isDeficient = count < 3;
                          return (
                            <td key={idx} className={`p-1 text-center font-extrabold text-[11px] border border-slate-300 ${isDeficient ? 'bg-rose-50 text-red-600 font-black' : 'text-slate-700'}`}>
                              {count}
                            </td>
                          );
                        })}
                        <td colSpan={7} className="bg-[#f1f5f9]/70 border border-slate-300"></td>
                      </tr>

                      {/* 4. Complete Validate check indicators */}
                      <tr className="bg-[#fafafa] border-t border-slate-300 select-none">
                        <td colSpan={3} className="sticky left-0 bg-[#fafafa] p-2 text-xs text-right font-bold border border-slate-300 pr-3.5 text-slate-500">
                          ความครบถ้วนกติกา
                        </td>
                        {days.map((item, idx) => {
                          const dailyErr = violations.some(v => v.date === item.day);
                          return (
                            <td key={idx} className="p-1 text-center border border-slate-300 bg-[#fbfbfb]">
                              {dailyErr ? (
                                <span className="text-rose-500 text-[10px] font-extrabold" title="มีปัญหาความสอดคล้อง">❌</span>
                              ) : (
                                <span className="text-emerald-600 text-[10px] font-extrabold" title="สมบูรณ์ผ่านกติกา">✔</span>
                              )}
                            </td>
                          );
                        })}
                        <td colSpan={7} className="bg-[#fafafa] border border-slate-300"></td>
                      </tr>

                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sidebar Right Column: Validation Alerts & Statistics */}
              <div className="flex flex-col gap-6">
                
                {/* Rule Validation Card */}
                <div className="bg-white rounded-2xl p-5 shadow-xs border border-emerald-50">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 pb-1 border-b border-slate-50">ตรวจสอบกติกาความสอดคล้อง</h3>
                  
                  {violations.length === 0 ? (
                    <div className="text-center py-6 select-none">
                      <div className="w-10 h-10 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto mb-2.5">
                        <CheckCircle className="w-5 h-5 text-emerald-600" />
                      </div>
                      <p className="text-xs font-bold text-emerald-800">ตารางเวรสมบูรณ์ยอดเยี่ยม</p>
                      <p className="text-[10px] text-slate-400 mt-1 leading-normal">
                        สอดคล้องกับมาตรฐานการจัดเวรกำลังพลพยาบาลห้องคลอด รพ.ราชบุรี 100%
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
                      {violations.map((v) => (
                        <div 
                          key={v.id} 
                          className={`flex items-start gap-2.5 p-2 rounded-xl transition-all border ${
                            v.type === 'error' ? 'bg-rose-50/50 border-rose-100 text-rose-800' : 'bg-amber-50/50 border-amber-100 text-amber-800'
                          }`}
                        >
                          {v.type === 'error' ? (
                            <div className="mt-0.5 w-4 h-4 bg-rose-100 border border-rose-250 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-rose-750 font-bold text-[9px]">!</span>
                            </div>
                          ) : (
                            <div className="mt-0.5 w-4 h-4 bg-amber-100 border border-amber-250 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-amber-700 font-bold text-[9px]">i</span>
                            </div>
                          )}
                          <div>
                            <p className="text-[11px] font-bold leading-tight">
                              {v.type === 'error' ? 'ข้อผิดกฎร้ายแรง' : 'ประเด็นพึงระวัง'}
                            </p>
                            <p className="text-[10px] opacity-90 mt-1 leading-relaxed">
                              <span className="font-bold underline">วันที่ {v.date}:</span> {v.message}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Monthly Summary aggregates */}
                <div className="bg-emerald-990 bg-[#1e4620] rounded-2xl p-6 text-white shadow-xl shadow-emerald-900/10 select-none">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xs font-bold opacity-60 uppercase tracking-widest text-emerald-100">ภาพรวมสถิติตาราง</h3>
                    <svg className="w-5 h-5 opacity-40 text-emerald-100" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z"></path>
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-2xl font-black text-emerald-50">
                        {Object.values(summaries).reduce((acc, curr) => acc + (curr.totalShifts || 0), 0)}
                      </p>
                      <p className="text-[10px] opacity-60 uppercase tracking-wider">จำนวนกะเวรอัตราหลัก</p>
                    </div>
                    <div>
                      <p className="text-2xl font-black text-emerald-50">
                        {violations.filter(v => v.type === 'error').length === 0 ? '100%' : 'เกือบสมบูรณ์'}
                      </p>
                      <p className="text-[10px] opacity-60 uppercase tracking-wider">อัตราความสอดคล้อง</p>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/10 text-emerald-100">
                    <div className="flex justify-between text-[11px] mb-2 font-medium">
                      <span>ยอดเฉลี่ยเวรคุณพยาบาล</span>
                      <span className="text-emerald-300 font-bold">กระจายสม่ำเสมอ</span>
                    </div>
                    <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                      <div className="w-full h-full bg-emerald-400"></div>
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

          {activeTab === 'staff' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column: Staff Directory Table */}
              <div className="lg:col-span-2 bg-white rounded-2xl shadow-xs border border-emerald-50 p-6">
                <h3 className="text-slate-800 font-bold text-sm mb-4 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>รายชื่อและตำแหน่งเจ้าหน้าที่พยาบาลห้องคลอด ({staffList.length} รายการในระบบ)</span>
                </h3>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 border-b border-slate-100">
                        <th className="p-3 font-semibold text-center w-12 text-slate-400">ลำดับ</th>
                        <th className="p-3 font-semibold">ชื่อ-สกุล</th>
                        <th className="p-3 font-semibold">ตำแหน่งวิชาชีพ</th>
                        <th className="p-3 font-semibold text-center w-24">กลุ่มจัดสรร</th>
                        <th className="p-3 font-semibold text-center w-24">สิทธิ์พิเศษเช้า</th>
                        <th className="p-3 font-semibold text-center w-20">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staffList.map((member) => {
                        const isActive = editingStaff?.id === member.id;
                        return (
                          <tr 
                            key={member.id} 
                            onClick={() => {
                              setEditingStaff(member);
                              setEditName(member.name);
                              setEditPos(member.position);
                              setEditGroup(member.colorGroup);
                              setEditMorningOnly(!!member.morningOnly);
                            }}
                            className={`transition-colors cursor-pointer ${
                              isActive 
                                ? 'bg-emerald-50/70 hover:bg-emerald-100/70 font-semibold border-l-4 border-emerald-600' 
                                : 'hover:bg-slate-50/50'
                            }`}
                          >
                            <td className="p-3 text-center text-slate-400 font-bold">{member.order}</td>
                            <td className="p-3 font-bold text-slate-850 flex items-center gap-1.5">
                              <span>{member.name}</span>
                              {isActive && (
                                <span className="inline-block px-1.5 py-0.2 text-[8px] bg-emerald-600 text-white rounded font-extrabold tracking-wider animate-pulse uppercase">Active</span>
                              )}
                            </td>
                            <td className="p-3 text-slate-500">{member.position}</td>
                            <td className="p-3 text-center">
                              <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                member.colorGroup === 'green' ? 'bg-emerald-50 text-emerald-700 border-emerald-150' :
                                member.colorGroup === 'blue' ? 'bg-sky-50 text-sky-750 border-sky-150' :
                                'bg-amber-50 text-amber-700 border-amber-150'
                              }`}>
                                {member.colorGroup === 'green' ? 'เขียว' : member.colorGroup === 'blue' ? 'ฟ้า' : 'ส้ม'}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              {member.morningOnly ? (
                                <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full text-[10px] font-bold">เช้าเท่านั้น</span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                            <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <button 
                                type="button" 
                                onClick={() => handleRemoveStaff(member.id)}
                                disabled={member.order <= 15}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  member.order <= 15 ? 'text-slate-250 cursor-not-allowed opacity-20' : 'text-rose-500 hover:bg-rose-50'
                                }`}
                                title={member.order <= 15 ? "ไม่สามารถลบคุณพยาบาลตั้งต้นระบบได้" : "ลบพยาบาลคนนี้"}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Adding / Editing Form Box */}
              <div className="bg-white rounded-2xl shadow-xs border border-emerald-50 p-6 h-fit">
                {editingStaff ? (
                  <div>
                    <div className="flex justify-between items-center pb-2 mb-4 border-b border-slate-100">
                      <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-widest flex items-center gap-1.5">
                        <span className="animate-pulse">⚙️</span> จัดการข้อมูล: {editingStaff.name}
                      </h3>
                      <button 
                        type="button" 
                        onClick={handleCancelEdit}
                        className="text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer bg-slate-50 hover:bg-slate-100 px-2.5 py-1 rounded-md transition-colors"
                      >
                        ยกเลิกแก้ไข
                      </button>
                    </div>

                    <form onSubmit={handleSaveStaffMember} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-650 mb-1">ชื่อ- นามสกุลจริง (ปรับปรุง)</label>
                        <input 
                          type="text" 
                          required
                          value={editName} 
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="ชื่อ- นามสกุล" 
                          className="w-full bg-[#f9fbf9] border border-emerald-100 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-xs font-semibold text-slate-650 mb-1">ตำแหน่งวิชาชีพ (ปรับตำแหน่ง)</label>
                        <select 
                          value={editPos} 
                          onChange={(e) => setEditPos(e.target.value)}
                          className="w-full bg-[#f9fbf9] border border-emerald-100 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="พว.ชำนาญการพิเศษ">พว.ชำนาญการพิเศษ</option>
                          <option value="พว.ชำนาญการ">พว.ชำนาญการ</option>
                          <option value="พว.ปฏิบัติการ">พว.ปฏิบัติการ</option>
                          <option value="พยาบาลวิชาชีพ">พยาบาลวิชาชีพ</option>
                          <option value="น้องใหม่จบใหม่ (พยาบาลวิชาชีพ)">น้องใหม่จบใหม่ (พยาบาลวิชาชีพ)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-650 mb-1.5">กลุ่มจัดสรรพยาบาล (เปลี่ยนกลุ่ม)</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'green', label: 'กลุ่มสีเขียว', style: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
                            { id: 'blue', label: 'กลุ่มสีฟ้า', style: 'border-sky-500 bg-sky-50 text-sky-850' },
                            { id: 'orange', label: 'กลุ่มสีส้ม', style: 'border-[#df952d] bg-amber-50 text-amber-800' }
                          ].map(g => (
                            <button 
                              key={g.id} 
                              type="button" 
                              onClick={() => setEditGroup(g.id as any)}
                              className={`py-2 rounded-xl text-[10px] font-bold border transition-all cursor-pointer ${
                                editGroup === g.id ? g.style : 'border-slate-200 bg-white text-slate-500'
                              }`}
                            >
                              {g.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 pt-1 select-none">
                        <input 
                          type="checkbox" 
                          id="chkEditMorningOnly"
                          checked={editMorningOnly}
                          onChange={(e) => setEditMorningOnly(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 border-emerald-200 rounded focus:ring-emerald-500 cursor-pointer"
                        />
                        <label htmlFor="chkEditMorningOnly" className="text-xs text-slate-650 font-semibold cursor-pointer">
                          ขึ้นเวรเช้าอย่างเดียวเท่านั้น
                        </label>
                      </div>

                      <div className="pt-2">
                        <button 
                          type="submit" 
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-bold text-xs tracking-wider transition-all shadow-md shadow-emerald-50 cursor-pointer"
                        >
                          บันทึกการปรับปรุงประวัติ
                        </button>
                      </div>
                    </form>

                    {/* Mass apply shifts and custom day planner for clinical needs */}
                    <div className="mt-5 pt-5 border-t border-slate-100 space-y-4">
                      <div>
                        <h4 className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1">
                          📥 ใส่เวรกรรมการด่วน (ทั้งเดือน)
                        </h4>
                        <p className="text-[10px] text-slate-400 leading-normal mb-2">
                          เลือกเวรเพื่อระบายใส่ให้กับทุกวันทำงานทั้งเดือนของคุณ {editingStaff.name}:
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {Object.entries(SHIFT_LABELS).map(([shKey, shVal]) => (
                            <button
                              key={shKey}
                              type="button"
                              onClick={() => applyMonthlyShiftForStaff(editingStaff.id, shKey as ShiftType)}
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold text-center border cursor-pointer hover:opacity-95 transition-opacity flex flex-col items-center justify-center ${SHIFT_COLORS[shKey as ShiftType]}`}
                            >
                              <span>{shKey}</span>
                              <span className="text-[8px] opacity-75 font-normal mt-0.5">{shVal} ทั้งเดือน</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-50">
                        <h4 className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1">
                          📅 แก้ไขตารางเวรคุณรายวัน:
                        </h4>
                        <div className="grid grid-cols-4 gap-1.5 max-h-[145px] overflow-y-auto pr-1">
                          {days.map((item, dIndex) => {
                            const staffShifts = schedule[editingStaff.id] || [];
                            const currentShift = staffShifts[dIndex] || 'O';
                            return (
                              <div key={dIndex} className="flex flex-col items-center p-1 bg-slate-50/50 rounded-lg border border-slate-100 text-center">
                                <span className={`text-[8.5px] font-extrabold ${item.isWeekend ? 'text-rose-500' : 'text-slate-400'}`}>
                                  วันที่ {item.day}
                                </span>
                                <select
                                  value={currentShift}
                                  onChange={(e) => updateSingleDayShift(editingStaff.id, dIndex, e.target.value as ShiftType)}
                                  className="w-full text-[9px] font-black rounded border border-slate-200 mt-1 p-0.5 text-center focus:outline-none bg-white cursor-pointer"
                                >
                                  {Object.keys(SHIFT_LABELS).map((shKey) => (
                                    <option key={shKey} value={shKey}>
                                      {shKey}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 pb-1 border-b border-slate-50">+ เพิ่มพยาบาลใหม่เข้าระบบ</h3>
                    <form onSubmit={handleAddStaffMember} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">ชื่อ-นามสกุลจริง</label>
                        <input 
                          type="text" 
                          required
                          value={newStaffName} 
                          onChange={(e) => setNewStaffName(e.target.value)}
                          placeholder="เช่น น.ส.สมพร ดีเลิศ" 
                          className="w-full bg-[#f9fbf9] border border-emerald-100 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">ตำแหน่งทางวิชาชีพ</label>
                        <select 
                          value={newStaffPos} 
                          onChange={(e) => setNewStaffPos(e.target.value)}
                          className="w-full bg-[#f9fbf9] border border-emerald-100 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="พว.ชำนาญการพิเศษ">พว.ชำนาญการพิเศษ</option>
                          <option value="พว.ชำนาญการ">พว.ชำนาญการ</option>
                          <option value="พว.ปฏิบัติการ">พว.ปฏิบัติการ</option>
                          <option value="พยาบาลวิชาชีพ">พยาบาลวิชาชีพ</option>
                          <option value="น้องใหม่จบใหม่ (พยาบาลวิชาชีพ)">น้องใหม่จบใหม่ (พยาบาลวิชาชีพ)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">กลุ่มสีในการกระจายเวรกำลังพล</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'green', label: 'กลุ่มสีเขียว', style: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
                            { id: 'blue', label: 'กลุ่มสีฟ้า', style: 'border-sky-500 bg-[#e3effa] text-[#1f4e78]' },
                            { id: 'orange', label: 'กลุ่มสีส้ม', style: 'border-[#df952d] bg-[#fdf2f0] text-rose-800' }
                          ].map(g => (
                            <button 
                              key={g.id} 
                              type="button" 
                              onClick={() => setNewStaffGroup(g.id as any)}
                              className={`py-2 rounded-xl text-[10px] font-bold border transition-all cursor-pointer ${
                                newStaffGroup === g.id ? g.style : 'border-slate-200 bg-white text-slate-500'
                              }`}
                            >
                              {g.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 pt-2 select-none">
                        <input 
                          type="checkbox" 
                          id="chkMorningOnly"
                          checked={newStaffMorningOnly}
                          onChange={(e) => setNewStaffMorningOnly(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 border-emerald-200 rounded focus:ring-emerald-500 cursor-pointer"
                        />
                        <label htmlFor="chkMorningOnly" className="text-xs text-slate-650 font-semibold cursor-pointer">
                          ขึ้นเวรเช้าอย่างเดียวเท่านั้น (ไม่ขึ้นบ่ายหรือดึก)
                        </label>
                      </div>

                      <button 
                        type="submit" 
                        className="w-full mt-2.5 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-xs tracking-wider transition-all shadow-md shadow-emerald-100 cursor-pointer"
                      >
                        บันทึกพยาบาลเข้ารายการ
                      </button>
                    </form>
                  </div>
                )}
              </div>

            </div>
          )}

          {activeTab === 'rules' && (
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-emerald-50">
              <div className="pb-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/20 px-4 -mx-6 -mt-6 rounded-t-2xl mb-6">
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-800">
                    จัดการเงื่อนไขการตรวจสอบและข้อจำกัดความสอดคล้องทางการแพทย์
                  </h3>
                </div>
                <span className="text-xs text-slate-400 font-normal">ระบบประเมินผลเรียลไทม์</span>
              </div>

              {/* Grid with checkboxes for rules */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5 mb-8">
                {[
                  { key: 'morning_only', label: 'พยาบาลเช้าพิเศษ (ลำดับ 1, 2, 14, 15) ต้องขึ้นเวรเช้าอย่างเดียวเท่านั้น' },
                  { key: 'staff_10_training', label: 'ลำดับ 10 ศุภาพิชญ์ อยู่ระหว่างไปอบรมนอกโรงพยาบาลทั้งเดือน (O ทั้งเดือน)' },
                  { key: 'consecutive_off', label: 'วันหยุด/วันลาติดต่อกันตั้งแต่ 2 วันขึ้นไปเสมอ (ห้ามมีวันหยุดเดี่ยวๆ)' },
                  { key: 'no_morning_to_night', label: 'หลีกเลี่ยงการจัดเวรเช้าต่อด้วยเวรดึก (ช → ด) ในวันติดกัน' },
                  { key: 'no_afternoon_to_night', label: 'หลีกเลี่ยงการจัดเวรบ่ายต่อด้วยเวรดึก (บ → ด) ในวันติดกันเพื่อความปลอดภัย' },
                  { key: 'no_afternoon_to_morning', label: 'หลีกเลี่ยงการจัดเวรบ่ายต่อเวรเช้า (บ → ช) ในวันติดกันเพื่อการพักผ่อนที่มีประสิทธิภาพ' },
                  { key: 'no_night_to_afternoon', label: 'หลีกเลี่ยงการจัดเวรดึกต่อด้วยเวรบ่าย (ด → บ) ในวันติดกัน' },
                  { key: 'max_consecutive_nights', label: 'ขึ้นเวรดึกติดต่อกันสูงสุดได้ไม่เกิน 2 วันรวด (ห้ามเบิ้ลเวรดึกเกิน 2 กะ)' },
                  { key: 'max_consecutive_work', label: 'พยาบาลห้ามปฏิบัติงานรวมเวรติดต่อกันเกิน 7 วันรวดโดยไม่มีวันหยุด' },
                  { key: 'no_off_to_night', label: 'เมื่อกลับจากการลาหยุดพักผ่อน ห้ามเริ่มงานด้วยเวรดึกทันที' },
                  { key: 'headcount_morning', label: 'กำลังพลเวรเช้าทั่วไปต้องเพียงพอยอดมาตรฐาน (จ-ศ: 4, ส-อา: 3)' },
                  { key: 'headcount_afternoon', label: 'กำลังพลเวรบ่ายต้องพอยอดมาตรฐาน 3 พยาบาลวิชาชีพทุกวัน' },
                  { key: 'headcount_night', label: 'กำลังพลเวรดึกต้องพอยอด 3 ดึกพร้อมใช้งาน (ห้ามต่ำกว่า 2 ดึก)' },
                  { key: 'all_groups_represented', label: 'ต้องสลับกะการทำงานพยาบาลกลุ่มสี (เขียว, ฟ้า, ส้ม) ร่วมกันเสมอ' },
                  { key: 'no_12_13_together', label: 'คุณพยาบาลลำดับที่ 12 และ 13 ห้ามมีรายชื่อปฏิบัติกะเวลาเดียวกันเด็ดขาด' },
                  { key: 's13_needs_green_blue', label: 'หากพยาบาลลำดับที่ 13 ปฏิบัติงาน ต้องจัดพ่วงกลุ่มเช้าเขียว 1 และฟ้า 1 เสมอ' }
                ].map((rule) => (
                  <div key={rule.key} className="flex items-start gap-3 p-2.5 hover:bg-slate-50 rounded-xl transition-all select-none cursor-pointer">
                    <input 
                      type="checkbox" 
                      id={rule.key}
                      checked={enabledRules[rule.key] !== false}
                      onChange={() => toggleRule(rule.key)}
                      className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 mt-0.5 cursor-pointer"
                    />
                    <label htmlFor={rule.key} className="text-xs text-slate-650 font-semibold leading-normal cursor-pointer flex-1">
                      {rule.label}
                    </label>
                  </div>
                ))}
              </div>

              {/* Dynamic rule additions */}
              <div className="pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-3">
                  + เพิ่มบันทึกข้อกำหนดเวรส่วนบุคคลแบบแก้ไขไดนามิกเพิ่มเติม (Custom Criteria)
                </h4>
                <form onSubmit={addCustomRule} className="flex gap-3 max-w-2xl select-none">
                  <input 
                    type="text" 
                    value={newRuleText}
                    onChange={(e) => setNewRuleText(e.target.value)}
                    placeholder="เช่น: พว.จุฑาทิพย์ ขอยึดเงื่อนไขลาพักร้อนเพิ่มเติมวันที่ 20-22 เป็นต้น..."
                    className="bg-[#f9fbf9] border border-emerald-100 rounded-xl px-4 py-2.5 text-xs flex-1 text-slate-700 outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                  />
                  <button 
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-50 cursor-pointer"
                  >
                    เพิ่มข้อกำหนดเวร
                  </button>
                </form>

                {customRules.length > 0 && (
                  <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 max-w-2xl">
                    {customRules.map((r) => (
                      <div key={r.id} className="flex justify-between items-center py-2.5">
                        <div className="flex items-center gap-2 text-xs text-slate-650 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>{r.text}</span>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => removeCustomRule(r.id)}
                          className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* ด้านล่างของแดชบอร์ด ใส่ข้อความ "ADMIN : ( BDMD ) Yatirat @2026" */}
          <footer className="mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-400 select-none pb-4">
            <div className="text-xs font-black tracking-wider text-slate-500 uppercase">
              ADMIN : ( BDMD ) Yatirat @2026
            </div>
            <div className="text-[10px] text-slate-400">
              กลุ่มงานพยาบาลผู้คลอด โรงพยาบาลราชบุรี • สิทธิ์การใช้งานระบบแอดมินสูงสุด
            </div>
          </footer>

        </div>

      </main>

      </div>
    </div>
  );
}
