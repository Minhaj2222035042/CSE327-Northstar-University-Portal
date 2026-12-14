import { Alert } from 'react-native';
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { request } from '../../src/api/client';
import { SessionProvider, useSession } from '../../src/auth/SessionContext';
import Login from '../../src/screens/Login';
import Schedule from '../../src/screens/Schedule';
import { Attendance, Grades } from '../../src/screens/Records';
import { Explanation } from '../../src/screens/Advisor';
import { SectionDetails } from '../../src/screens/Courses';
import { usePortal } from '../../src/hooks/useResource';
import { Routes } from '../../src/navigation/App';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));
jest.mock('../../src/api/client', () => ({ request: jest.fn() }));
jest.mock('../../src/hooks/useResource', () => ({ usePortal: jest.fn(), useResource: jest.fn() }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }) => children,
  DefaultTheme: { colors: {} },
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }) => children,
    Screen: ({ name }) => {
      const { Text } = require('react-native');
      return <Text>{name}</Text>;
    },
  }),
}));
jest.mock('@react-navigation/bottom-tabs', () => ({ createBottomTabNavigator: () => ({}) }));

const token = 'a'.repeat(64);
configure({ asyncUtilTimeout: 8000 });
const user = { id: 'S001', role: 'Student', name: 'Fixture Student' };
const section = {
  id: 'SEC', code: 'QA101', title: 'Fixture Course', section: '2', credits: 3,
  schedule: 'Tue 10:00–11:30', room: '201', facultyId: 'F001', capacity: 10, enrolled: 1,
  active: true, courseActive: true, semester: 'Fall',
};
const data = {
  sections: [section], enrollments: [{ studentId: user.id, sectionId: section.id }],
  faculty: [{ id: 'F001', name: 'Fixture Faculty' }], capabilities: { enrollmentDrops: true },
  attendance: [{ sectionId: section.id, date: '2026-12-01', marks: { [user.id]: 'Present' } }],
  publishedGrades: [{ sectionId: section.id, semester: 'Fall', grades: { [user.id]: 'A' } }],
  gradePoints: { A: 4 }, academicSummaries: [
    { studentId: user.id, cgpa: 4, completedCredits: 3, semesters: [{ semester: 'Fall', gpa: 4, completedCredits: 3 }] },
  ],
};

function Authenticated({ children }) {
  return useSession().session ? children : null;
}

function StudentScreen({ children }) {
  return <SessionProvider><Authenticated>{children}</Authenticated></SessionProvider>;
}

beforeEach(() => {
  jest.resetAllMocks();
  SecureStore.getItemAsync.mockResolvedValue(token);
  SecureStore.setItemAsync.mockResolvedValue(undefined);
  SecureStore.deleteItemAsync.mockResolvedValue(undefined);
  request.mockResolvedValue({ user, token });
  usePortal.mockReturnValue({ data, busy: false, error: '', refresh: jest.fn() });
});

afterEach(() => jest.restoreAllMocks());

test('login validates missing input, toggles password and handles credential errors', async () => {
  SecureStore.getItemAsync.mockResolvedValue(null);
  request.mockRejectedValueOnce(new Error('University ID, password or role is incorrect.'));
  render(<SessionProvider><Login /></SessionProvider>);
  fireEvent.press(await screen.findByRole('button', { name: 'Sign in' }));
  expect(screen.getByText('Enter a valid Student ID.')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Student ID'), user.id);
  fireEvent.changeText(screen.getByLabelText('Password'), 'fictional');
  fireEvent.press(screen.getByText('Show password'));
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
  fireEvent.press(screen.getByText('Sign in'));
  expect(await screen.findByText(/password or role is incorrect/)).toBeTruthy();
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Sign in'));
  await waitFor(() => expect(SecureStore.setItemAsync).toHaveBeenCalledWith('northstar.student.session', token));
});

test('restoration gates routes and an expired session returns to login', async () => {
  request.mockRejectedValueOnce(Object.assign(new Error('Expired'), { status: 401 }));
  const first = render(<SessionProvider><Routes /></SessionProvider>);
  expect(screen.getByText('Login')).toBeTruthy();
  expect(screen.queryByText('Student')).toBeNull();
  await waitFor(() => expect(SecureStore.deleteItemAsync).toHaveBeenCalled());
  first.unmount();
  render(<SessionProvider><Routes /></SessionProvider>);
  expect(await screen.findByText('Student')).toBeTruthy();
  expect(screen.queryByText('Login')).toBeNull();
});

test('section cards and schedule render live section details; drop requires confirmation', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  render(<StudentScreen><Schedule /></StudentScreen>);
  expect(await screen.findByText('QA101 · Section 2')).toBeTruthy();
  expect(screen.getByText(/Room 201/)).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Drop QA101'));
  expect(request).not.toHaveBeenCalledWith('/registrations/SEC/drop', expect.anything());
  await act(async () => { await alert.mock.calls[0][2][1].onPress(); });
  expect(request).toHaveBeenCalledWith('/registrations/SEC/drop', { token, method: 'PATCH' });
  expect(await screen.findByText('QA101 dropped.')).toBeTruthy();
  alert.mockRestore();
});

test('registration submits the confirmed section to the shared API', async () => {
  usePortal.mockReturnValue({ data: { ...data, enrollments: [] }, busy: false, error: '', refresh: jest.fn() });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  render(<StudentScreen><SectionDetails route={{ params: { id: 'SEC' } }} /></StudentScreen>);
  fireEvent.press(await screen.findByText('Register for section'));
  await act(async () => { await alert.mock.calls[0][2][1].onPress(); });
  expect(request).toHaveBeenCalledWith('/registrations', { token, method: 'POST', body: { sectionIds: ['SEC'] } });
  expect(await screen.findByText('Registration saved for QA101.')).toBeTruthy();
  alert.mockRestore();
});

test('records show history, published grades and GPA, with a retry on resource error', async () => {
  const first = render(<StudentScreen><Attendance /><Grades /></StudentScreen>);
  expect(await screen.findByText('2026-12-01 · Present')).toBeTruthy();
  expect(screen.getByText('100.0%')).toBeTruthy();
  expect(screen.getByText('Cumulative GPA 4.00')).toBeTruthy();
  expect(screen.getByText(/A \(4.0 points\)/)).toBeTruthy();
  first.unmount();
  const refresh = jest.fn();
  usePortal.mockReturnValue({ busy: true, error: '', refresh });
  const second = render(<StudentScreen><Attendance /></StudentScreen>);
  expect(await screen.findByLabelText('Loading')).toBeTruthy();
  usePortal.mockReturnValue({ busy: false, error: 'Portal unavailable.', refresh });
  second.rerender(<StudentScreen><Attendance /></StudentScreen>);
  fireEvent.press(screen.getByText('Retry'));
  expect(refresh).toHaveBeenCalled();
});

test('advisor displays rejection explanations and omits registration for an ineligible section', () => {
  render(<Explanation suggested={new Set()} onOpen={jest.fn()} course={{
    code: 'QA201', title: 'Planning fixture', credits: 3, status: 'ineligible',
    reasons: [], rejectionReasons: ['Missing prerequisites: QA101.'],
    prerequisites: [{ code: 'QA101', met: false }],
    sections: [{ id: 's', section: '1', schedule: 'Tue', availableSeats: 5, reasons: [], status: 'eligible' }],
  }} />);
  expect(screen.getByText('Missing prerequisites: QA101.')).toBeTruthy();
  expect(screen.queryByText('Review section 1')).toBeNull();
});
