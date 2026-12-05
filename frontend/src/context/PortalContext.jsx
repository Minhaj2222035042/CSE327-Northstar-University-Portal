import { PortalContext } from "./portalContext.js";

import { useState, useRef } from "react";

import {
  ROLES,
  hasPermission,
} from "../services/permissions.js";

import {
  STORAGE_KEY,
  loadPortalStore,
  savePortalStore,
} from "../services/portalStore.js";

import {
  migrateLegacyData,
} from "../services/migration.js";

import {
  appendAuditEntry,
} from "../services/audit.js";



const demoActors = {
  Student: {
    id: "2026001",
    name: "Demo Student",
    role: ROLES.STUDENT,
  },
  Faculty: {
    id: "F001",
    name: "Demo Faculty",
    role: ROLES.FACULTY,
  },
  Admin: {
    id: "A001",
    name: "Demo Admin",
    role: ROLES.ADMIN,
  },
};

export function PortalProvider({ children }) {
  const [data, setData] = useState(() => {
    if (localStorage.getItem(STORAGE_KEY) === null) {
      return migrateLegacyData();
    }

    return loadPortalStore();
  });

  const dataRef = useRef(data);

  const [role, setRole] = useState(ROLES.STUDENT);

  const [selectedStudentId, setSelectedStudentId] =
    useState("2026001");

  const [selectedFacultyId, setSelectedFacultyId] =
    useState("F001");

  const actor = demoActors[role];

  function can(permission) {
    return hasPermission(role, permission);
  }

  function changeRole(nextRole) {
    if (!Object.values(ROLES).includes(nextRole)) {
      throw new Error("Invalid portal role.");
    }

    setRole(nextRole);
    setSelectedStudentId("2026001");
    setSelectedFacultyId("F001");
  }

  function selectStudent(studentId) {
    if (!can("admin.selectStudent")) {
      throw new Error("Permission denied.");
    }

    const student = dataRef.current.students.find(
      s => s.id === studentId
    );

    if (!student) {
      throw new Error("Student not found.");
    }

    setSelectedStudentId(studentId);
  }

  function selectFaculty(facultyId) {
    if (!can("admin.selectFaculty")) {
      throw new Error("Permission denied.");
    }

    const faculty = dataRef.current.faculty.find(
      f => f.id === facultyId
    );

    if (!faculty) {
      throw new Error("Faculty not found.");
    }

    setSelectedFacultyId(facultyId);
  }

  function commitChange(permission, updater, audit) {
    if (!can(permission)) {
      throw new Error("Permission denied.");
    }

    const next = updater(
      structuredClone(dataRef.current)
    );

    if (!next || next.version !== 2) {
      throw new Error("Invalid portal data.");
    }

    const updated = {
      ...next,
      activityHistory: appendAuditEntry(
        dataRef.current.activityHistory,
        {
          ...audit,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
        }
      ),
    };

    savePortalStore(updated);

    dataRef.current = updated;
    setData(updated);

    return updated;
  }

  const value = {
    data,
    role,
    actor,
    can,
    changeRole,
    selectedStudentId,
    selectedFacultyId,
    selectStudent,
    selectFaculty,
    commitChange,
  };

  return (
    <PortalContext.Provider value={value}>
      {children}
    </PortalContext.Provider>
  );
}


