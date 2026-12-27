/**
 * تسجيل عمليات الدعم الفني الحساسة (التعطيل، التفعيل، الحذف النهائي) في مجموعة audit_logs في Firestore.
 */
import { addDoc, collection } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type SupportAuditActionType =
  | 'disable_account'
  | 'enable_account'
  | 'delete_account'
  | 'delete_circle'
  | 'delete_wird_entry'
  | 'delete_notification'
  | 'delete_notification_batch';

export interface SupportAuditInput {
  action: SupportAuditActionType;
  actorId: string;
  actorName: string;
  targetId: string;
  targetName: string;
  targetType: 'student' | 'supervisor' | 'circle' | 'wird_entry' | 'notification';
  details: string;
}

export async function logSupportAudit(input: SupportAuditInput): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      action: input.action,
      actorId: input.actorId,
      actorName: input.actorName,
      actorRole: 'support',
      targetId: input.targetId,
      targetName: input.targetName,
      targetType: input.targetType,
      details: input.details,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'audit_logs');
  }
}
