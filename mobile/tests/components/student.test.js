import { Alert } from 'react-native';
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { request } from '../../src/api/client';
import { SessionProvider, useSession } from '../../src/auth/SessionContext';
import Login from '../../src/screens/Login';
import { RoomFinder } from '../../src/components/Room';
import Schedule from '../../src/screens/Schedule';
import { Attendance, Billing, Grades, Profile } from '../../src/screens/Records';
import Home from '../../src/screens/Home';
import { Catalog, CourseDetails, SectionDetails } from '../../src/screens/Courses';
import { usePortal, useResource } from '../../src/hooks/useResource';
import { Routes } from '../../src/navigation/App';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));
jest.mock('../../src/api/client', () => ({ request: jest.fn() }));
jest.mock('../../src/hooks/useResource', () => ({ usePortal: jest.fn(), useResource: jest.fn() }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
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
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);

const token = 'a'.repeat(64);
configure({ asyncUtilTimeout: 8000 });
const user = { id: 'S001', role: 'Student', name: 'Fixture Student' };
const section = {
  id: 'SEC', code: 'QA101', title: 'Fixture Course', section: '2', credits: 3,
  schedule: 'Tue 10:00–11:30', room: '201', facultyId: 'F001', capacity: 10, enrolled: 1,
  active: true, courseActive: true, semester: 'Fall',
  meetings: [{ day: 'tue', start: 600, end: 690 }],
};
const data = {
  sections: [section], enrollments: [{ studentId: user.id, sectionId: section.id }],
  faculty: [{ id: 'F001', name: 'Fixture Faculty', department: 'Engineering' }],
  students: [{ ...user, department: 'Engineering' }],
  capabilities: { enrollmentDrops: true, invoices: true },
  courses: [{ code: section.code, title: section.title, credits: section.credits }],
  advisorRules: [{ code: section.code, prerequisite: 'QA100' }],
  studentPayments: [{ id: 'pay', date: '2026-12-01', status: 'Verified', amount: 500 }],
  studentInvoices: [{ id: 'fee', description: 'Term tuition', status: 'Pending', amount: 900 }],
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
  useResource.mockImplementation(path => {
    if (path.endsWith('/attendance-summary')) return { data: [{ id: 'QA', code: 'QA101', section: 2,
      semester: 'Fall', title: 'Fixture Course', present: 1, absent: 0, remaining: 2,
      planned: 3, unmarked: 0, percentage: 100 }] };
    if (path.endsWith('/result-summary')) return { data: [{ semester: 'Spring', cgpa: 3, gpa: 3,
      earned: 3, cumulativeEarned: 3 }] };
    return { data: { cgpa: '3.20', trend: 'Improving' }, error: '' };
  });
});

afterEach(() => jest.restoreAllMocks());

test('room finder searches catalog sections and handles missing routes', () => {
  render(<RoomFinder />);
  const search = screen.getByLabelText('Search classrooms');
  fireEvent.changeText(search, 'missing');
  expect(screen.getByText('No matching sections.')).toBeTruthy();
  fireEvent.changeText(search, '201');
  fireEvent.press(screen.getByText('How to Get There'));
  expect(screen.getByText('Navigation instructions are not available for this classroom.')).toBeTruthy();
});

test('room details display verified steps in order', () => {
  usePortal.mockReturnValue({ data: { sections: [{ ...section, classroom: {
    building: 'Fixture Hall', floor: '2', start: 'Fixture entrance', steps: ['Fixture step A','Fixture step B'],
  }}] } });
  render(<RoomFinder />);
  fireEvent.changeText(screen.getByLabelText('Search classrooms'), 'hall');
  fireEvent.press(screen.getByText('Room Details'));
  fireEvent.press(screen.getAllByText('How to Get There').at(-1));
  expect(screen.getByText('2. Fixture step B')).toBeTruthy();
});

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
  expect(screen.queryByText('Advisor')).toBeNull();
});

test('section cards and schedule render live section details; drop requires confirmation', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  render(<StudentScreen><Schedule /></StudentScreen>);
  expect(await screen.findByText('10:00 AM – 11:30 AM')).toBeTruthy();
  expect(screen.getByText('Fixture Faculty')).toBeTruthy();
  fireEvent.press(screen.getByText('Daily'));
  fireEvent.press(screen.getByLabelText('Monday'));
  expect(screen.getByText('No class times listed for Monday.')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Tuesday'));
  expect(screen.getByText('10:00 AM – 11:30 AM')).toBeTruthy();
  fireEvent.press(screen.getByText('Registered'));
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
  expect(screen.getByRole('progressbar', { name: 'Attendance' })).toBeTruthy();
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

test('home and billing show backend totals, published progress and recorded registrations', async () => {
  const navigation = { navigate: jest.fn() };
  const first = render(<StudentScreen><Home navigation={navigation} /></StudentScreen>);
  expect(await screen.findByText('Fixture Student')).toBeTruthy();
  expect(screen.getByText('AI Academic Advisor')).toBeTruthy();
  fireEvent.press(screen.getByText('QA101 (2)'));
  expect(screen.getByText(/Attendance 100.00%/)).toBeTruthy();
  fireEvent.press(screen.getByText('Spring'));
  expect(screen.getByText(/CGPA 3.00/)).toBeTruthy();
  expect(screen.getByText('Semester · Fall')).toBeTruthy();
  expect(screen.getByText('Completed credits')).toBeTruthy();
  expect(screen.getByText('QA101 · Fixture Course · Section 2')).toBeTruthy();
  expect(screen.queryByText(/course advisor|recommendations/i)).toBeNull();
  fireEvent.press(screen.getByText('Browse courses'));
  expect(navigation.navigate).toHaveBeenCalledWith('Courses');
  fireEvent.press(screen.getByText('View timetable'));
  expect(navigation.navigate).toHaveBeenCalledWith('Schedule');
  first.unmount();
  render(<StudentScreen><Billing /></StudentScreen>);
  expect(await screen.findByText('Total payable')).toBeTruthy();
  expect(screen.getByText(/Verified · BDT/)).toBeTruthy();
  expect(screen.getByText(/Term tuition.*Pending/)).toBeTruthy();
});

test('catalog searches by title, filters teaching department, and opens course details', async () => {
  const navigation = { navigate: jest.fn() };
  const first = render(<StudentScreen><Catalog navigation={navigation} /></StudentScreen>);
  expect(await screen.findByText('Fixture Course')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Search course code or title'), 'absent');
  expect(screen.getByText('No courses match your search and filters.')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Search course code or title'), 'fixture');
  fireEvent.press(screen.getByText('Show filters'));
  fireEvent.changeText(screen.getByLabelText('Teaching department'), 'engineering');
  fireEvent.press(screen.getByLabelText('Details for QA101'));
  expect(navigation.navigate).toHaveBeenCalledWith('CourseDetails', { code: 'QA101' });
  first.unmount();
  render(<StudentScreen><CourseDetails navigation={navigation} route={{ params: { code: 'QA101' } }} /></StudentScreen>);
  expect(await screen.findByText('QA100')).toBeTruthy();
});

test('session recovery retries a connection loss and profile logout removes the secure token', async () => {
  request.mockRejectedValueOnce(new Error('Portal offline'));
  const first = render(<SessionProvider><Login /></SessionProvider>);
  expect(await screen.findByText('Portal offline')).toBeTruthy();
  fireEvent.press(screen.getByText('Retry'));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  first.unmount();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  render(<StudentScreen><Profile /></StudentScreen>);
  expect(await screen.findByText('Fixture Student')).toBeTruthy();
  fireEvent.press(screen.getByText('Sign out'));
  await act(async () => { await alert.mock.calls[0][2][1].onPress(); });
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('northstar.student.session');
  expect(request).toHaveBeenCalledWith('/auth/logout', { token, method: 'POST' });
  expect(screen.queryByText('Fixture Student')).toBeNull();
});
