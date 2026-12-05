export const initialAdminData = {
  sections: [
    {
      id: "S1",
      code: "CSE327",
      title: "Software Engineering",
      section: "1",
      capacity: 30,
      enrolled: 4,
      teacher: "Demo Faculty",
      active: true,
    },
    {
      id: "S2",
      code: "CSE331",
      title: "Computer Organization and Architecture",
      section: "2",
      capacity: 30,
      enrolled: 3,
      teacher: "Demo Faculty",
      active: true,
    },
  ],
  payments: [
    {
      id: "PAY-101",
      student: "Demo Student",
      studentId: "2026001",
      amount: 20000,
      date: "2026-11-25",
      reference: "DEMO-TXN-101",
      status: "Pending",
    },
    {
      id: "PAY-102",
      student: "Student Two",
      studentId: "2026002",
      amount: 15000,
      date: "2026-11-24",
      reference: "DEMO-TXN-102",
      status: "Pending",
    },
    {
      id: "PAY-103",
      student: "Student Three",
      studentId: "2026003",
      amount: 25000,
      date: "2026-11-23",
      reference: "DEMO-TXN-103",
      status: "Verified",
    },
  ],
  history: [],
};

export const initialFacultyPayments = [
  { id: 'SAL-202611', month: '2026-11', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '', method: 'Bank transfer', reference: '', status: 'Pending' },
  { id: 'HON-202610', month: '2026-10', type: 'Honorarium', basic: 8000, allowance: 0, deduction: 0, date: '2026-11-05', method: 'Bank transfer', reference: 'DEMO-HON-1001', status: 'Paid' },
  { id: 'SAL-202610', month: '2026-10', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '2026-10-29', method: 'Bank transfer', reference: 'DEMO-SAL-1001', status: 'Paid' },
  { id: 'SAL-202609', month: '2026-09', type: 'Salary', basic: 60000, allowance: 10000, deduction: 2500, date: '2026-09-30', method: 'Bank transfer', reference: 'DEMO-SAL-0901', status: 'Paid' },
];
