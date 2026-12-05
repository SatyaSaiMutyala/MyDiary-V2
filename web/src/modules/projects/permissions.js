import { useAuth } from '../../auth/AuthContext';

/**
 * Who may change what a project holds.
 *
 * An admin or the project's owner edits and deletes; everybody else can still move work along —
 * tick a task done, close a milestone, mitigate a risk — because that is the job. So this decides
 * which buttons are *shown*, not whether a person can work on the project.
 *
 * The same rule the Readiness tab uses. It is also only the screen's half of it: the server checks
 * the same thing on every write (controllers/projects.js `requireManage`), because a hidden button
 * is not a permission.
 *
 * @param {{ owner?: string, createdBy?: { name?: string } }} [p] the project
 * @returns {boolean}
 */
export function useCanManage(p) {
  const { user } = useAuth();
  if (!p || !user) return false;
  if (user.role === 'admin') return true;
  return p.owner === user.name || p.createdBy?.name === user.name;
}
