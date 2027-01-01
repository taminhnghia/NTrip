/**
 * NTRIP V8.5 UNIFIED — Extended Ecosystem Adapters Companion Registry
 * Preserves canonical TIM_ECOSYSTEM_CONNECTORS (length === 12) untouched
 * for backward compatibility while exposing BIZBOX, NEXA, and VISTA24
 * versioned integration contracts.
 *
 * Honest statuses only: never marks an unconfigured adapter as live.
 */

import { TIM_ECOSYSTEM_CONNECTORS, type EcosystemConnector } from './ntripOneCore';

export interface ExtendedEcosystemAdapterV85 extends EcosystemConnector {
  adapterProtocol: 'OUTBOX_HMAC_V1_2' | 'CONTRACT_DRAFT';
  syncMode: 'PULL_PUSH_DEFERRED' | 'EVENT_ONLY';
  requiresOwnerCredentials: boolean;
  notes: string;
}

export const EXTENDED_ECOSYSTEM_ADAPTERS_V85: readonly ExtendedEcosystemAdapterV85[] = [
  {
    id: 'bizbox',
    name: 'BIZBOX',
    category: 'erp',
    contractVersion: '1.2.0',
    entityOwner: 'bizbox_commerce',
    connectionStatus: 'UNCONFIGURED',
    dataScopes: ['merchant.read', 'catalog.sync', 'order.events', 'invoice.sync'],
    customerZero: false,
    adapterProtocol: 'OUTBOX_HMAC_V1_2',
    syncMode: 'PULL_PUSH_DEFERRED',
    requiresOwnerCredentials: true,
    notes: 'Deferred until BIZBOX API credentials and callback HMAC secret are provisioned by Owner.',
  },
  {
    id: 'nexa',
    name: 'NEXA',
    category: 'platform',
    contractVersion: '1.2.0',
    entityOwner: 'nexa_automation',
    connectionStatus: 'UNCONFIGURED',
    dataScopes: ['workflow.trigger', 'crm.read', 'lead.events'],
    customerZero: false,
    adapterProtocol: 'OUTBOX_HMAC_V1_2',
    syncMode: 'EVENT_ONLY',
    requiresOwnerCredentials: true,
    notes: 'Contract-defined event sink for automation workflows; zero live endpoint configured.',
  },
  {
    id: 'vista24',
    name: 'VISTA24',
    category: 'hospitality',
    contractVersion: '1.2.0',
    entityOwner: 'vista24_property',
    connectionStatus: 'CONTRACT_READY',
    dataScopes: ['property.sync', 'inventory.read', 'booking.events', 'folio.events'],
    customerZero: false,
    adapterProtocol: 'CONTRACT_DRAFT',
    syncMode: 'PULL_PUSH_DEFERRED',
    requiresOwnerCredentials: true,
    notes: 'Schema contract mapped to NTrip PMS rooms/folio model; live sync remains OFF until credentials exist.',
  },
] as const;

/**
 * Returns the full combined list of ecosystem connectors (12 canonical + 3 V8.5 extended = 15)
 * without mutating TIM_ECOSYSTEM_CONNECTORS.
 */
export function getAllEcosystemConnectorsV85(): readonly EcosystemConnector[] {
  return [...TIM_ECOSYSTEM_CONNECTORS, ...EXTENDED_ECOSYSTEM_ADAPTERS_V85];
}
