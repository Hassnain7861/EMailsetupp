export * from "./generated/api";
export * from "./generated/types";

// Re-export common types with standardized names
export {
  GetLeadsParams,
  CreateLeadInput,
  CreateLeadInputCustomFields,
  ImportLeadsInput,
  ImportResult,
  CreateCampaignInput,
  SendCampaignInput,
  SendResult,
} from "./generated/api";
