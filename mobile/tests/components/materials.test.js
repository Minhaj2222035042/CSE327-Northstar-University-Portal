import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import StudyMaterials from '../../src/screens/StudyMaterials';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/', downloadAsync: jest.fn(), deleteAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('../../src/auth/SessionContext', () => ({ useSession: () => ({ session: { token: 'fixture' } }) }));
jest.mock('../../src/hooks/useResource', () => ({ useResource: () => ({ busy: false, data: {
  sections: [{ section_id: 'a', course_code: 'QA101', section_number: '4', semester: 'Spring' }],
  materials: [{ section_id: 'a', material_id: '7', title: 'Introduction', lecture_number: '1',
    original_file_name: 'notes.pdf', file_type: 'application/pdf', uploaded_at: '2025-01-01' }],
} }) }));

test('downloads selected lecture with the student token and shares a local file', async () => {
  process.env.EXPO_PUBLIC_API_URL = 'https://example.org/api';
  FS.downloadAsync.mockResolvedValue({ status: 200 });
  await render(<StudyMaterials />);
  await fireEvent.press(screen.getByText('Download and share'));
  await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
  expect(FS.downloadAsync).toHaveBeenCalledWith('https://example.org/api/materials/7/download',
    expect.stringContaining('notes.pdf'), { headers: { Authorization: 'Bearer fixture' } });
});
