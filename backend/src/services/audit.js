
import { query } from '../db.js';

export async function writeAuditLog({
  actorId,
  action,
  entityType,
  entityId = null,
  ipAddress = null,
  metadata = {}
}) {
  if (!actorId || !action || !entityType) {
    throw new Error('Missing required audit log information.');
  }

  await query(
    `INSERT INTO audit_logs (
      actor_id,
      action,
      entity_type,
      entity_id,
      ip_adress,
      metadata
    )
    VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      actorId,
      action,
      entityType,
      entityId,
      ipAddress,
      JSON.stringify(metadata)
    ]
  );
}
