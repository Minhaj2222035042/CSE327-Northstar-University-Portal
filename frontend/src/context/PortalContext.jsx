import { useAuth } from "../hooks/useAuth.js";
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





export function PortalProvider({ children }) {
  const [data, setData] = useState(() => {
    if (localStorage.getItem(STORAGE_KEY) === null) {
      return migrateLegacyData();
    }

    return loadPortalStore();
  });

  const dataRef = useRef(data);

  const { user } = useAuth();
  const role = user?.role ?? null;

  const [adminStudentId, setSelectedStudentId] =
    useState(() => data.students[0]?.id ?? "");

  const [adminFacultyId, setSelectedFacultyId] =
    useState(() => data.faculty[0]?.id ?? "");

  const actor = user;

  const selectedStudentId =
    role === ROLES.STUDENT
      ? actor?.id
      : role === ROLES.ADMIN
        ? adminStudentId
        : null;

  const selectedFacultyId =
    role === ROLES.FACULTY
      ? actor?.id
      : role === ROLES.ADMIN
        ? adminFacultyId
        : null;

  function can(permission) {
    return Boolean(actor) && hasPermission(role, permission);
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
