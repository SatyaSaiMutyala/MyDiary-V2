// All project mutations — the prototype's action functions (15306–15413, 15636–15666) against the API.
// Every prompt/confirm/alert text is kept; each edit is one request to the matching sub-resource endpoint,
// and a refused request shows the server's own message word for word.
//
// The dialogs are MyDiary's own (components/Dialogs), never the browser's — so every one of these is
// async, and each answer is awaited before the next question is asked. Cancel on ANY question abandons
// the whole chain: it returns null (a blank answer is ''), so nothing further is asked and nothing is saved.
import { useAppStore } from '../../store/AppStore';
import { errorMessage } from '../../store/api/baseApi';
import { useDialog } from '../../components/Dialogs';
import {
  useAddCriterionMutation, useAddExternalMutation, useAddKpiMutation, useAddMemberMutation, useAddMilestoneMutation,
  useAddProjectCommentMutation, useAddProjectRiskMutation, useAddProjectTaskMutation, useDuplicateProjectMutation,
  useRemoveCriterionMutation, useRemoveExternalMutation, useRemoveKpiMutation, useRemoveMemberMutation,
  useRemoveMilestoneMutation, useRemoveProjectMutation, useRemoveProjectRiskMutation, useRemoveProjectTaskMutation,
  useUpdateCriterionMutation, useUpdateExternalMutation, useUpdateKpiMutation, useUpdateMemberMutation,
  useUpdateMilestoneMutation, useUpdateProjectRiskMutation, useUpdateProjectTaskMutation,
} from '../../store/api/projectsApi';


/**
 * @param {object} [project] the project the panes are showing — the prompts read their menus off it.
 * Portfolio actions (`duplicateProject`, `deleteProject`) take the project object instead.
 */
export default function useProjectActions(project) {
  const { state } = useAppStore();
  const dlg = useDialog();
  const me = state.viewer.name;

  const [addMilestone] = useAddMilestoneMutation();
  const [updateMilestone] = useUpdateMilestoneMutation();
  const [addCriterion] = useAddCriterionMutation();
  const [updateCriterion] = useUpdateCriterionMutation();
  const [addTask] = useAddProjectTaskMutation();
  const [updateTask] = useUpdateProjectTaskMutation();
  const [addRisk] = useAddProjectRiskMutation();
  const [updateRisk] = useUpdateProjectRiskMutation();
  const [addKpi] = useAddKpiMutation();
  const [addMember] = useAddMemberMutation();
  const [addExternal] = useAddExternalMutation();
  const [addComment] = useAddProjectCommentMutation();
  const [updateKpi] = useUpdateKpiMutation();
  const [updateMember] = useUpdateMemberMutation();
  const [updateExternal] = useUpdateExternalMutation();
  const [removeMilestone] = useRemoveMilestoneMutation();
  const [removeCriterion] = useRemoveCriterionMutation();
  const [removeTask] = useRemoveProjectTaskMutation();
  const [removeRisk] = useRemoveProjectRiskMutation();
  const [removeKpi] = useRemoveKpiMutation();
  const [removeMember] = useRemoveMemberMutation();
  const [removeExternal] = useRemoveExternalMutation();
  const [duplicate] = useDuplicateProjectMutation();
  const [remove] = useRemoveProjectMutation();

  /** Runs a mutation and shows the server's message as-is if it refuses. */
  const run = async (mutation, arg) => {
    try {
      await mutation(arg).unwrap();
      return true;
    } catch (err) {
      await dlg.alert(errorMessage(err));
      return false;
    }
  };

  const milestoneOf = (mid) => (project?.milestones || []).find((m) => m.id === mid);
  const riskOf = (rid) => (project?.risks || []).find((r) => r.id === rid);

  return {
    toggleMilestone(pid, mid) {
      const m = milestoneOf(mid);
      if (!m) return;
      return run(updateMilestone, { id: pid, milestoneId: mid, status: m.status === 'done' ? 'todo' : 'done' });
    },
    updateMilestoneStatus(pid, mid, s) {
      return run(updateMilestone, { id: pid, milestoneId: mid, status: s });
    },
    /**
     * Everything below is driven by a modal rather than a chain of typed prompts, so a date is
     * picked from a calendar instead of spelled out, and a person is chosen from the staff list
     * instead of typed into a box where a misspelling reaches nobody.
     *
     * Each returns true when it saved, so the modal knows whether to close or stay open with the
     * server's own message on screen.
     */
    saveMilestone(pid, milestoneId, body) {
      return milestoneId
        ? run(updateMilestone, { id: pid, milestoneId, ...body })
        : run(addMilestone, { id: pid, ...body, owner: body.owner || me });
    },
    async deleteMilestone(pid, mid) {
      const m = milestoneOf(mid);
      if (!m) return false;
      // Said plainly, because the tasks and risks under it do not go with it.
      if (!(await dlg.confirm(`Delete the milestone "${m.name}"?\n\nIts tasks and risks stay on the project as project-level work. This cannot be undone.`))) return false;
      return run(removeMilestone, { id: pid, milestoneId: mid });
    },
    updateTaskStatus(pid, tid, s) {
      return run(updateTask, { id: pid, taskId: tid, status: s });
    },
    saveTask(pid, taskId, body) {
      return taskId
        ? run(updateTask, { id: pid, taskId, ...body })
        : run(addTask, { id: pid, ...body, assignee: body.assignee || me });
    },
    async deleteTask(pid, tid) {
      const t = (project?.tasks || []).find((x) => x.id === tid);
      if (!t) return false;
      if (!(await dlg.confirm(`Delete the task "${t.title}"? This cannot be undone.`))) return false;
      return run(removeTask, { id: pid, taskId: tid });
    },
    toggleRisk(pid, rid) {
      const r = riskOf(rid);
      if (!r) return;
      return run(updateRisk, { id: pid, riskId: rid, status: r.status === 'mitigated' ? 'open' : 'mitigated' });
    },
    saveRisk(pid, riskId, body) {
      return riskId
        ? run(updateRisk, { id: pid, riskId, ...body })
        : run(addRisk, { id: pid, ...body, owner: body.owner || me });
    },
    async deleteRisk(pid, rid) {
      const r = riskOf(rid);
      if (!r) return false;
      if (!(await dlg.confirm(`Delete the risk "${r.title}"? This cannot be undone.`))) return false;
      return run(removeRisk, { id: pid, riskId: rid });
    },
    toggleAcceptanceCriterion(pid, mid, idx) {
      const m = milestoneOf(mid);
      const c = m && (m.acceptanceCriteria || [])[idx];
      if (!c) return;
      // The API closes the milestone itself once the last criterion is ticked.
      return run(updateCriterion, { id: pid, milestoneId: mid, index: idx, done: !c.done });
    },
    async addAcceptanceCriterion(pid, mid) {
      const txt = await dlg.prompt('Acceptance criterion (e.g. "All SOPs HOD-signed"):');
      if (!txt || !txt.trim()) return;
      return run(addCriterion, { id: pid, milestoneId: mid, text: txt.trim() });
    },
    async editAcceptanceCriterion(pid, mid, idx) {
      const m = milestoneOf(mid);
      const c = m && (m.acceptanceCriteria || [])[idx];
      if (!c) return false;
      const txt = await dlg.prompt('Acceptance criterion:', c.text);
      if (txt === null || !txt.trim()) return false;
      return run(updateCriterion, { id: pid, milestoneId: mid, index: idx, text: txt.trim() });
    },
    async deleteAcceptanceCriterion(pid, mid, idx) {
      const m = milestoneOf(mid);
      const c = m && (m.acceptanceCriteria || [])[idx];
      if (!c) return false;
      if (!(await dlg.confirm(`Remove the acceptance criterion "${c.text}"?`))) return false;
      return run(removeCriterion, { id: pid, milestoneId: mid, index: idx });
    },
    async addProjComment(pid, txt) {
      const t = (txt || '').trim();
      if (!t) return false;
      return run(addComment, { id: pid, text: t });
    },
    /** KPIs pane — the prototype only promised this dialog; it now writes through the KPI endpoint. */
    saveKpi(pid, kpiId, body) {
      return kpiId ? run(updateKpi, { id: pid, kpiId, ...body }) : run(addKpi, { id: pid, ...body });
    },
    async deleteKpi(pid, kid) {
      const k = (project?.kpis || []).find((x) => x.id === kid);
      if (!k) return false;
      if (!(await dlg.confirm(`Delete the KPI "${k.name}"? This cannot be undone.`))) return false;
      return run(removeKpi, { id: pid, kpiId: kid });
    },
    saveMember(pid, memberId, body) {
      return memberId ? run(updateMember, { id: pid, memberId, ...body }) : run(addMember, { id: pid, ...body });
    },
    async deleteMember(pid, memberId, name) {
      if (!(await dlg.confirm(`Take ${name} off this project's team?`))) return false;
      return run(removeMember, { id: pid, memberId });
    },
    saveExternal(pid, memberId, body) {
      return memberId ? run(updateExternal, { id: pid, memberId, ...body }) : run(addExternal, { id: pid, ...body });
    },
    async deleteExternal(pid, memberId, name) {
      if (!(await dlg.confirm(`Remove ${name} from this project's external collaborators?`))) return false;
      return run(removeExternal, { id: pid, memberId });
    },
    async duplicateProject(p) {
      if (!p) return false;
      if (!(await dlg.confirm('Duplicate "' + p.name + '" as a new project?'))) return false;
      const ok = await run(duplicate, p.id);
      if (ok) await dlg.alert('✓ Project duplicated.');
      return ok;
    },
    async deleteProject(p) {
      if (!p) return false;
      if (!(await dlg.confirm('Delete project "' + p.name + '"? This cannot be undone.'))) return false;
      return run(remove, p.id);
    },
  };
}
