import {useRef} from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '../auth/SessionContext';
import { colors } from '../components/ui';
import Login from '../screens/Login';
import Home from '../screens/Home';
import { Catalog, CourseDetails, SectionDetails } from '../screens/Courses';
import { RoomFinder } from '../components/Room';
import Schedule from '../screens/Schedule';
import StudyMaterials from '../screens/StudyMaterials';
import { Attendance, Billing, Grades, Profile, Records } from '../screens/Records';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.teal, background: colors.background } };
const tabIcons = { Rooms: 'place', Home: 'home', Courses: 'school', Schedule: 'calendar-today', Records: 'description', Profile: 'person-outline' };

function Tabs() {
  return <Tab.Navigator backBehavior="history" screenOptions={({ route }) => ({
    tabBarActiveTintColor: colors.teal,
    tabBarInactiveTintColor: colors.muted,
    tabBarIcon: ({ color, size }) => <MaterialIcons name={tabIcons[route.name]} color={color} size={size} />,
    tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
    headerTintColor: colors.navy,
  })}>
    <Tab.Screen name="Home" component={Home} options={{ title: 'Northstar University', tabBarLabel: 'Home' }} />
    <Tab.Screen name="Courses" component={Catalog} />
    <Tab.Screen name="Schedule" component={Schedule} />
    <Tab.Screen name="Rooms" component={RoomFinder} options={{ title: 'Campus Room Finder', tabBarLabel: 'Rooms' }} />
    <Tab.Screen name="Records" component={Records} options={{ title: 'Academic records', tabBarLabel: 'Records' }} />
    <Tab.Screen name="Profile" component={Profile} />
  </Tab.Navigator>;
}

export function Routes() {
  const { session, api } = useSession();
  function logView(state) {
    if (!session || !state) return;
    let route = state.routes[state.index];
    while (route?.state) route = route.state.routes[route.state.index];
    const page = {Attendance:"Attendance", Grades:"Grade Sheet", Schedule:"Class Schedule"}[route?.name];
    if (page && route.key !== last.current) {
      void api("/student/views",{method:"POST",body:{page}}).catch(()=>{});
    }
    last.current=route?.key;
  }
  const last=useRef(null);
  return <NavigationContainer theme={theme} onStateChange={logView}>
    <Stack.Navigator screenOptions={{ headerTintColor: colors.navy }}>
      {session ? <>
        <Stack.Screen name="Student" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="CourseDetails" component={CourseDetails} options={{ title: 'Course details' }} />
        <Stack.Screen name="SectionDetails" component={SectionDetails} options={{ title: 'Section details' }} />
        <Stack.Screen name="Attendance" component={Attendance} />
        <Stack.Screen name="Study Materials" component={StudyMaterials} />
        <Stack.Screen name="Grades" component={Grades} options={{ title: 'Grade sheet' }} />
        <Stack.Screen name="Billing" component={Billing} />
      </> : <Stack.Screen name="Login" component={Login} options={{ headerShown: false }} />}
    </Stack.Navigator>
  </NavigationContainer>;
}

export default function App() {
  return <SafeAreaProvider>
    <StatusBar barStyle="dark-content" />
    <SessionProvider><Routes /></SessionProvider>
  </SafeAreaProvider>;
}
