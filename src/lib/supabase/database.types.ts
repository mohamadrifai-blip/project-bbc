
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "acceptance_decisions": {
                  Row: {
                    "conditions": string | null,"decided_at": string,"decided_by": string,"decision": string,"evidence_document_id": string | null,"id": string,"initiative_id": string,"readiness_snapshot": NonNullable<Json>,"reason": string | null,"superseded_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "conditions"?: string | null,"decided_at"?: string,"decided_by"?: string,"decision": string,"evidence_document_id"?: string | null,"id"?: string,"initiative_id": string,"readiness_snapshot": NonNullable<Json>,"reason"?: string | null,"superseded_at"?: string | null
                  }
                  Update: {
                    "conditions"?: string | null,"decided_at"?: string,"decided_by"?: string,"decision"?: string,"evidence_document_id"?: string | null,"id"?: string,"initiative_id"?: string,"readiness_snapshot"?: NonNullable<Json>,"reason"?: string | null,"superseded_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "acceptance_decisions_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acceptance_decisions_evidence_document_id_fkey"
      columns: ["evidence_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acceptance_decisions_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "acceptance_decisions_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    }
                  ]
                },"action_item_dependencies": {
                  Row: {
                    "action_item_id": string,"created_at": string,"created_by": string | null,"depends_on_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_item_id": string,"created_at"?: string,"created_by"?: string | null,"depends_on_id": string
                  }
                  Update: {
                    "action_item_id"?: string,"created_at"?: string,"created_by"?: string | null,"depends_on_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "action_item_dependencies_action_item_id_fkey"
      columns: ["action_item_id"]
isOneToOne: false
      referencedRelation: "action_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_item_dependencies_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_item_dependencies_depends_on_id_fkey"
      columns: ["depends_on_id"]
isOneToOne: false
      referencedRelation: "action_items"
      referencedColumns: ["id"]
    }
                  ]
                },"action_items": {
                  Row: {
                    "activity_id": string | null,"assigned_to": string,"completed_at": string | null,"completion_notes": string | null,"created_at": string,"created_by": string,"department_id": string | null,"description": string | null,"due_date": string | null,"id": string,"initiative_id": string | null,"milestone_id": string | null,"priority": string,"project_id": string | null,"purchase_order_id": string | null,"requirement_id": string | null,"responsible_party": string,"start_date": string | null,"status": string,"status_note": string | null,"title": string,"updated_at": string | null,"updated_by": string | null,"vendor_contact_id": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id"?: string | null,"assigned_to": string,"completed_at"?: string | null,"completion_notes"?: string | null,"created_at"?: string,"created_by"?: string,"department_id"?: string | null,"description"?: string | null,"due_date"?: string | null,"id"?: string,"initiative_id"?: string | null,"milestone_id"?: string | null,"priority"?: string,"project_id"?: string | null,"purchase_order_id"?: string | null,"requirement_id"?: string | null,"responsible_party"?: string,"start_date"?: string | null,"status"?: string,"status_note"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "activity_id"?: string | null,"assigned_to"?: string,"completed_at"?: string | null,"completion_notes"?: string | null,"created_at"?: string,"created_by"?: string,"department_id"?: string | null,"description"?: string | null,"due_date"?: string | null,"id"?: string,"initiative_id"?: string | null,"milestone_id"?: string | null,"priority"?: string,"project_id"?: string | null,"purchase_order_id"?: string | null,"requirement_id"?: string | null,"responsible_party"?: string,"start_date"?: string | null,"status"?: string,"status_note"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "action_items_activity_id_fkey"
      columns: ["activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "action_items_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "action_items_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_vendor_contact_id_fkey"
      columns: ["vendor_contact_id"]
isOneToOne: false
      referencedRelation: "vendor_contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "action_items_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"activities": {
                  Row: {
                    "action_item_id": string | null,"activity_type": string,"agenda": string | null,"created_at": string,"created_by": string,"decisions": string | null,"id": string,"initiative_id": string | null,"milestone_id": string | null,"notes": string | null,"occurred_at": string,"project_id": string | null,"purchase_order_id": string | null,"requirement_id": string | null,"title": string,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_item_id"?: string | null,"activity_type": string,"agenda"?: string | null,"created_at"?: string,"created_by"?: string,"decisions"?: string | null,"id"?: string,"initiative_id"?: string | null,"milestone_id"?: string | null,"notes"?: string | null,"occurred_at": string,"project_id"?: string | null,"purchase_order_id"?: string | null,"requirement_id"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null,"visibility"?: string
                  }
                  Update: {
                    "action_item_id"?: string | null,"activity_type"?: string,"agenda"?: string | null,"created_at"?: string,"created_by"?: string,"decisions"?: string | null,"id"?: string,"initiative_id"?: string | null,"milestone_id"?: string | null,"notes"?: string | null,"occurred_at"?: string,"project_id"?: string | null,"purchase_order_id"?: string | null,"requirement_id"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_action_item_id_fkey"
      columns: ["action_item_id"]
isOneToOne: false
      referencedRelation: "action_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "activities_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "activities_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_participants": {
                  Row: {
                    "activity_id": string,"created_at": string,"created_by": string | null,"external_name": string | null,"external_organization": string | null,"id": string,"user_id": string | null,"vendor_contact_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"created_at"?: string,"created_by"?: string | null,"external_name"?: string | null,"external_organization"?: string | null,"id"?: string,"user_id"?: string | null,"vendor_contact_id"?: string | null
                  }
                  Update: {
                    "activity_id"?: string,"created_at"?: string,"created_by"?: string | null,"external_name"?: string | null,"external_organization"?: string | null,"id"?: string,"user_id"?: string | null,"vendor_contact_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_participants_activity_id_fkey"
      columns: ["activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_participants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_participants_vendor_contact_id_fkey"
      columns: ["vendor_contact_id"]
isOneToOne: false
      referencedRelation: "vendor_contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"approvals": {
                  Row: {
                    "comment": string | null,"created_at": string,"created_by": string | null,"currency_code": string,"decided_at": string | null,"decided_by": string | null,"decided_on": string | null,"decision": string,"evidence_document_id": string | null,"id": string,"pr_revision": number,"purchase_request_id": string,"recorded_by": string | null,"snapshot": NonNullable<Json>,"snapshot_total": number,"step_no": number,"submitted_at": string,"submitted_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code": string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_on"?: string | null,"decision"?: string,"evidence_document_id"?: string | null,"id"?: string,"pr_revision": number,"purchase_request_id": string,"recorded_by"?: string | null,"snapshot": NonNullable<Json>,"snapshot_total": number,"step_no"?: number,"submitted_at"?: string,"submitted_by": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_on"?: string | null,"decision"?: string,"evidence_document_id"?: string | null,"id"?: string,"pr_revision"?: number,"purchase_request_id"?: string,"recorded_by"?: string | null,"snapshot"?: NonNullable<Json>,"snapshot_total"?: number,"step_no"?: number,"submitted_at"?: string,"submitted_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approvals_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "approvals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_evidence_document_id_fkey"
      columns: ["evidence_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_request_totals"
      referencedColumns: ["purchase_request_id"]
    },{
      foreignKeyName: "approvals_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approvals_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "asset_tag": string | null,"assigned_to": string | null,"condition": string | null,"created_at": string,"created_by": string | null,"goods_receipt_item_id": string | null,"id": string,"location_id": string | null,"notes": string | null,"ownership": string,"product_id": string,"project_id": string | null,"purchase_order_item_id": string | null,"received_at": string | null,"serial_number": string,"serial_source": string,"status": string,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_tag"?: string | null,"assigned_to"?: string | null,"condition"?: string | null,"created_at"?: string,"created_by"?: string | null,"goods_receipt_item_id"?: string | null,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"ownership"?: string,"product_id": string,"project_id"?: string | null,"purchase_order_item_id"?: string | null,"received_at"?: string | null,"serial_number": string,"serial_source": string,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "asset_tag"?: string | null,"assigned_to"?: string | null,"condition"?: string | null,"created_at"?: string,"created_by"?: string | null,"goods_receipt_item_id"?: string | null,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"ownership"?: string,"product_id"?: string,"project_id"?: string | null,"purchase_order_item_id"?: string | null,"received_at"?: string | null,"serial_number"?: string,"serial_source"?: string,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_goods_receipt_item_id_fkey"
      columns: ["goods_receipt_item_id"]
isOneToOne: false
      referencedRelation: "goods_receipt_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "assets_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "assets_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"after_data": Json | null,"before_data": Json | null,"changed_columns": (string)[] | null,"id": number,"occurred_at": string,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"changed_columns"?: (string)[] | null,"id"?: never,"occurred_at"?: string,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"changed_columns"?: (string)[] | null,"id"?: never,"occurred_at"?: string,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_user_id_fkey"
      columns: ["actor_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"companies": {
                  Row: {
                    "address": string | null,"code": string,"country_code": string,"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"legal_name": string,"tax_id": string | null,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"code": string,"country_code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"legal_name": string,"tax_id"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"code"?: string,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"legal_name"?: string,"tax_id"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"currencies": {
                  Row: {
                    "code": string,"is_active": boolean,"minor_unit": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"minor_unit"?: number,"name": string
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"minor_unit"?: number,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"departments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"dev_issues": {
                  Row: {
                    "action_item_id": string | null,"category": string,"created_at": string,"created_by": string | null,"description": string | null,"from_risk_id": string | null,"id": string,"impact": string | null,"initiative_id": string,"issue_number": string,"kind": string,"likelihood": string | null,"milestone_id": string | null,"owner_id": string,"plan": string | null,"resolution_note": string | null,"resolved_date": string | null,"responsible_party": string,"root_cause": string | null,"scenario_id": string | null,"session_id": string | null,"severity": string,"status": string,"target_date": string | null,"title": string,"updated_at": string | null,"updated_by": string | null,"vendor_contact_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action_item_id"?: string | null,"category"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"from_risk_id"?: string | null,"id"?: string,"impact"?: string | null,"initiative_id": string,"issue_number"?: string,"kind": string,"likelihood"?: string | null,"milestone_id"?: string | null,"owner_id": string,"plan"?: string | null,"resolution_note"?: string | null,"resolved_date"?: string | null,"responsible_party"?: string,"root_cause"?: string | null,"scenario_id"?: string | null,"session_id"?: string | null,"severity": string,"status"?: string,"target_date"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null
                  }
                  Update: {
                    "action_item_id"?: string | null,"category"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"from_risk_id"?: string | null,"id"?: string,"impact"?: string | null,"initiative_id"?: string,"issue_number"?: string,"kind"?: string,"likelihood"?: string | null,"milestone_id"?: string | null,"owner_id"?: string,"plan"?: string | null,"resolution_note"?: string | null,"resolved_date"?: string | null,"responsible_party"?: string,"root_cause"?: string | null,"scenario_id"?: string | null,"session_id"?: string | null,"severity"?: string,"status"?: string,"target_date"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dev_issues_action_item_id_fkey"
      columns: ["action_item_id"]
isOneToOne: false
      referencedRelation: "action_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_from_risk_id_fkey"
      columns: ["from_risk_id"]
isOneToOne: false
      referencedRelation: "dev_issues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "dev_issues_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_scenario_id_fkey"
      columns: ["scenario_id"]
isOneToOne: false
      referencedRelation: "scenario_latest"
      referencedColumns: ["scenario_id"]
    },{
      foreignKeyName: "dev_issues_scenario_id_fkey"
      columns: ["scenario_id"]
isOneToOne: false
      referencedRelation: "test_scenarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "dev_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_issues_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "scenario_latest"
      referencedColumns: ["session_id"]
    },{
      foreignKeyName: "dev_issues_vendor_contact_id_fkey"
      columns: ["vendor_contact_id"]
isOneToOne: false
      referencedRelation: "vendor_contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"dev_sessions": {
                  Row: {
                    "activity_id": string,"cancelled_reason": string | null,"created_at": string,"created_by": string | null,"environment": string | null,"evaluated_at": string | null,"evaluated_by": string | null,"features_demonstrated": string | null,"id": string,"initiative_id": string,"location": string | null,"meeting_url": string | null,"milestone_id": string | null,"objectives": string | null,"product_versions": string | null,"session_number": string,"session_type": string,"status": string,"summary": string | null,"technical_capabilities": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"cancelled_reason"?: string | null,"created_at"?: string,"created_by"?: string | null,"environment"?: string | null,"evaluated_at"?: string | null,"evaluated_by"?: string | null,"features_demonstrated"?: string | null,"id"?: string,"initiative_id": string,"location"?: string | null,"meeting_url"?: string | null,"milestone_id"?: string | null,"objectives"?: string | null,"product_versions"?: string | null,"session_number"?: string,"session_type": string,"status"?: string,"summary"?: string | null,"technical_capabilities"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "activity_id"?: string,"cancelled_reason"?: string | null,"created_at"?: string,"created_by"?: string | null,"environment"?: string | null,"evaluated_at"?: string | null,"evaluated_by"?: string | null,"features_demonstrated"?: string | null,"id"?: string,"initiative_id"?: string,"location"?: string | null,"meeting_url"?: string | null,"milestone_id"?: string | null,"objectives"?: string | null,"product_versions"?: string | null,"session_number"?: string,"session_type"?: string,"status"?: string,"summary"?: string | null,"technical_capabilities"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dev_sessions_activity_id_fkey"
      columns: ["activity_id"]
isOneToOne: true
      referencedRelation: "activities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_evaluated_by_fkey"
      columns: ["evaluated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "dev_sessions_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dev_sessions_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"dev_stages": {
                  Row: {
                    "code": string,"is_active": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"name": string,"sort_order": number
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"document_sequences": {
                  Row: {
                    "last_value": number,"sequence_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_value": number,"sequence_key": string
                  }
                  Update: {
                    "last_value"?: number,"sequence_key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_types": {
                  Row: {
                    "code": string,"default_access_class": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"default_access_class": string,"name": string
                  }
                  Update: {
                    "code"?: string,"default_access_class"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "access_class": string,"activity_id": string | null,"asset_id": string | null,"created_at": string,"created_by": string | null,"description": string | null,"document_date": string | null,"document_number": string | null,"document_type": string,"file_name": string,"file_size": number | null,"goods_receipt_id": string | null,"id": string,"initiative_id": string | null,"invoice_id": string | null,"license_id": string | null,"mime_type": string | null,"nda_id": string | null,"payment_id": string | null,"product_id": string | null,"project_id": string | null,"purchase_order_id": string | null,"purchase_request_id": string | null,"quotation_id": string | null,"related_action_item_id": string | null,"related_issue_id": string | null,"related_milestone_id": string | null,"requirement_id": string | null,"shipment_id": string | null,"status": string,"storage_path": string | null,"supersedes_document_id": string | null,"url": string | null,"vendor_id": string | null,"version": number,"withdraw_reason": string | null,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_class": string,"activity_id"?: string | null,"asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"document_date"?: string | null,"document_number"?: string | null,"document_type": string,"file_name": string,"file_size"?: number | null,"goods_receipt_id"?: string | null,"id"?: string,"initiative_id"?: string | null,"invoice_id"?: string | null,"license_id"?: string | null,"mime_type"?: string | null,"nda_id"?: string | null,"payment_id"?: string | null,"product_id"?: string | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"purchase_request_id"?: string | null,"quotation_id"?: string | null,"related_action_item_id"?: string | null,"related_issue_id"?: string | null,"related_milestone_id"?: string | null,"requirement_id"?: string | null,"shipment_id"?: string | null,"status"?: string,"storage_path"?: string | null,"supersedes_document_id"?: string | null,"url"?: string | null,"vendor_id"?: string | null,"version"?: number,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "access_class"?: string,"activity_id"?: string | null,"asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"document_date"?: string | null,"document_number"?: string | null,"document_type"?: string,"file_name"?: string,"file_size"?: number | null,"goods_receipt_id"?: string | null,"id"?: string,"initiative_id"?: string | null,"invoice_id"?: string | null,"license_id"?: string | null,"mime_type"?: string | null,"nda_id"?: string | null,"payment_id"?: string | null,"product_id"?: string | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"purchase_request_id"?: string | null,"quotation_id"?: string | null,"related_action_item_id"?: string | null,"related_issue_id"?: string | null,"related_milestone_id"?: string | null,"requirement_id"?: string | null,"shipment_id"?: string | null,"status"?: string,"storage_path"?: string | null,"supersedes_document_id"?: string | null,"url"?: string | null,"vendor_id"?: string | null,"version"?: number,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_activity_id_fkey"
      columns: ["activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_goods_receipt_id_fkey"
      columns: ["goods_receipt_id"]
isOneToOne: false
      referencedRelation: "goods_receipts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "documents_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoice_balances"
      referencedColumns: ["invoice_id"]
    },{
      foreignKeyName: "documents_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "spend_invoiced"
      referencedColumns: ["invoice_id"]
    },{
      foreignKeyName: "documents_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "spend_paid"
      referencedColumns: ["invoice_id"]
    },{
      foreignKeyName: "documents_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "license_overview"
      referencedColumns: ["license_id"]
    },{
      foreignKeyName: "documents_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "licenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_nda_id_fkey"
      columns: ["nda_id"]
isOneToOne: false
      referencedRelation: "ndas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "spend_paid"
      referencedColumns: ["payment_id"]
    },{
      foreignKeyName: "documents_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "documents_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_request_totals"
      referencedColumns: ["purchase_request_id"]
    },{
      foreignKeyName: "documents_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_technical_lines"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "documents_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_totals"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "documents_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_related_action_item_id_fkey"
      columns: ["related_action_item_id"]
isOneToOne: false
      referencedRelation: "action_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_related_issue_id_fkey"
      columns: ["related_issue_id"]
isOneToOne: false
      referencedRelation: "dev_issues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_related_milestone_id_fkey"
      columns: ["related_milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_related_milestone_id_fkey"
      columns: ["related_milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_supersedes_document_id_fkey"
      columns: ["supersedes_document_id"]
isOneToOne: true
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"goods_receipt_items": {
                  Row: {
                    "condition": string,"created_at": string,"created_by": string | null,"goods_receipt_id": string,"id": string,"location_id": string | null,"notes": string | null,"purchase_order_id": string,"purchase_order_item_id": string,"quantity_accepted": number | null,"quantity_received": number,"quantity_rejected": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "condition"?: string,"created_at"?: string,"created_by"?: string | null,"goods_receipt_id": string,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"purchase_order_id": string,"purchase_order_item_id": string,"quantity_accepted"?: number | null,"quantity_received": number,"quantity_rejected"?: number | null
                  }
                  Update: {
                    "condition"?: string,"created_at"?: string,"created_by"?: string | null,"goods_receipt_id"?: string,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"purchase_order_id"?: string,"purchase_order_item_id"?: string,"quantity_accepted"?: number | null,"quantity_received"?: number,"quantity_rejected"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "goods_receipt_items_goods_receipt_id_purchase_order_id_fkey"
      columns: ["goods_receipt_id","purchase_order_id"]
isOneToOne: false
      referencedRelation: "goods_receipts"
      referencedColumns: ["id","purchase_order_id"]
    },{
      foreignKeyName: "goods_receipt_items_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipt_items_purchase_order_item_id_purchase_order__fkey"
      columns: ["purchase_order_item_id","purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id","purchase_order_id"]
    }
                  ]
                },"goods_receipts": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"inspected_at": string | null,"inspected_by": string | null,"notes": string | null,"purchase_order_id": string,"receipt_number": string,"receipt_type": string,"received_at": string,"received_by": string,"shipment_id": string | null,"status": string,"updated_at": string | null,"updated_by": string | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"inspected_at"?: string | null,"inspected_by"?: string | null,"notes"?: string | null,"purchase_order_id": string,"receipt_number": string,"receipt_type": string,"received_at": string,"received_by": string,"shipment_id"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"inspected_at"?: string | null,"inspected_by"?: string | null,"notes"?: string | null,"purchase_order_id"?: string,"receipt_number"?: string,"receipt_type"?: string,"received_at"?: string,"received_by"?: string,"shipment_id"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "goods_receipts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_inspected_by_fkey"
      columns: ["inspected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "goods_receipts_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"handovers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"department_id": string | null,"handover_date": string,"id": string,"initiative_id": string,"note": string | null,"project_id": string | null,"recipient_name": string | null,"recipient_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"handover_date": string,"id"?: string,"initiative_id": string,"note"?: string | null,"project_id"?: string | null,"recipient_name"?: string | null,"recipient_type": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"handover_date"?: string,"id"?: string,"initiative_id"?: string,"note"?: string | null,"project_id"?: string | null,"recipient_name"?: string | null,"recipient_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "handovers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "handovers_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "handovers_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "handovers_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "handovers_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"initiative_events": {
                  Row: {
                    "actor_id": string | null,"event_type": string,"from_value": string | null,"id": number,"initiative_id": string,"occurred_at": string,"reason": string | null,"ref_id": string | null,"to_value": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"event_type": string,"from_value"?: string | null,"id"?: never,"initiative_id": string,"occurred_at"?: string,"reason"?: string | null,"ref_id"?: string | null,"to_value"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"event_type"?: string,"from_value"?: string | null,"id"?: never,"initiative_id"?: string,"occurred_at"?: string,"reason"?: string | null,"ref_id"?: string | null,"to_value"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "initiative_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_events_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "initiative_events_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    }
                  ]
                },"initiative_links": {
                  Row: {
                    "asset_id": string | null,"created_at": string,"created_by": string | null,"id": string,"initiative_id": string,"note": string | null,"project_id": string | null,"purchase_order_id": string | null,"purchase_request_id": string | null,"quotation_id": string | null,"requirement_id": string | null,"rfq_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"initiative_id": string,"note"?: string | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"purchase_request_id"?: string | null,"quotation_id"?: string | null,"requirement_id"?: string | null,"rfq_id"?: string | null
                  }
                  Update: {
                    "asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"initiative_id"?: string,"note"?: string | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"purchase_request_id"?: string | null,"quotation_id"?: string | null,"requirement_id"?: string | null,"rfq_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "initiative_links_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "initiative_links_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "initiative_links_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_request_totals"
      referencedColumns: ["purchase_request_id"]
    },{
      foreignKeyName: "initiative_links_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_technical_lines"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "initiative_links_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_totals"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "initiative_links_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_links_rfq_id_fkey"
      columns: ["rfq_id"]
isOneToOne: false
      referencedRelation: "rfqs"
      referencedColumns: ["id"]
    }
                  ]
                },"initiative_members": {
                  Row: {
                    "added_at": string,"added_by": string | null,"initiative_id": string,"member_role": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"initiative_id": string,"member_role"?: string | null,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"initiative_id"?: string,"member_role"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "initiative_members_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_members_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "initiative_members_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"initiative_vendors": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"initiative_id": string,"status": string,"updated_at": string | null,"updated_by": string | null,"vendor_contact_id": string | null,"vendor_id": string,"vendor_role": string,"withdrawn_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"initiative_id": string,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null,"vendor_id": string,"vendor_role"?: string,"withdrawn_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"initiative_id"?: string,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_contact_id"?: string | null,"vendor_id"?: string,"vendor_role"?: string,"withdrawn_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "initiative_vendors_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_vendors_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "initiative_vendors_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_vendors_vendor_contact_id_fkey"
      columns: ["vendor_contact_id"]
isOneToOne: false
      referencedRelation: "vendor_contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiative_vendors_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"initiatives": {
                  Row: {
                    "actual_completion_date": string | null,"business_objective": string,"created_at": string,"created_by": string | null,"department_id": string | null,"description": string | null,"development_type": string,"id": string,"initiative_number": string,"is_restricted": boolean,"outcome": string | null,"outcome_notes": string | null,"priority": string,"project_owner_id": string | null,"rnd_owner_id": string | null,"stage_code": string,"start_date": string | null,"status": string,"target_completion_date": string | null,"technical_pic_id": string | null,"technology_category_id": string | null,"title": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_completion_date"?: string | null,"business_objective": string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"description"?: string | null,"development_type": string,"id"?: string,"initiative_number"?: string,"is_restricted"?: boolean,"outcome"?: string | null,"outcome_notes"?: string | null,"priority"?: string,"project_owner_id"?: string | null,"rnd_owner_id"?: string | null,"stage_code"?: string,"start_date"?: string | null,"status"?: string,"target_completion_date"?: string | null,"technical_pic_id"?: string | null,"technology_category_id"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "actual_completion_date"?: string | null,"business_objective"?: string,"created_at"?: string,"created_by"?: string | null,"department_id"?: string | null,"description"?: string | null,"development_type"?: string,"id"?: string,"initiative_number"?: string,"is_restricted"?: boolean,"outcome"?: string | null,"outcome_notes"?: string | null,"priority"?: string,"project_owner_id"?: string | null,"rnd_owner_id"?: string | null,"stage_code"?: string,"start_date"?: string | null,"status"?: string,"target_completion_date"?: string | null,"technical_pic_id"?: string | null,"technology_category_id"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "initiatives_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiatives_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiatives_project_owner_id_fkey"
      columns: ["project_owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiatives_rnd_owner_id_fkey"
      columns: ["rnd_owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiatives_stage_code_fkey"
      columns: ["stage_code"]
isOneToOne: false
      referencedRelation: "dev_stages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "initiatives_technical_pic_id_fkey"
      columns: ["technical_pic_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "initiatives_technology_category_id_fkey"
      columns: ["technology_category_id"]
isOneToOne: false
      referencedRelation: "technology_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_locations": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"invoices": {
                  Row: {
                    "company_id": string,"created_at": string,"created_by": string,"currency_code": string,"down_payment_deducted": number,"due_date": string | null,"id": string,"invoice_date": string,"invoice_type": string,"notes": string | null,"other_charges": number,"payable_amount": number | null,"purchase_order_id": string | null,"shipment_id": string | null,"status": string,"status_reason": string | null,"subtotal": number,"tax_amount": number,"total_amount": number,"updated_at": string | null,"updated_by": string | null,"vendor_id": string,"vendor_invoice_number": string,"withholding_tax_amount": number
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"created_by"?: string,"currency_code": string,"down_payment_deducted"?: number,"due_date"?: string | null,"id"?: string,"invoice_date": string,"invoice_type"?: string,"notes"?: string | null,"other_charges"?: number,"payable_amount"?: never,"purchase_order_id"?: string | null,"shipment_id"?: string | null,"status"?: string,"status_reason"?: string | null,"subtotal": number,"tax_amount"?: number,"total_amount": number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string,"vendor_invoice_number": string,"withholding_tax_amount"?: number
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"created_by"?: string,"currency_code"?: string,"down_payment_deducted"?: number,"due_date"?: string | null,"id"?: string,"invoice_date"?: string,"invoice_type"?: string,"notes"?: string | null,"other_charges"?: number,"payable_amount"?: never,"purchase_order_id"?: string | null,"shipment_id"?: string | null,"status"?: string,"status_reason"?: string | null,"subtotal"?: number,"tax_amount"?: number,"total_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string,"vendor_invoice_number"?: string,"withholding_tax_amount"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "invoices_purchase_order_id_vendor_id_currency_code_company_fkey"
      columns: ["purchase_order_id","vendor_id","currency_code","company_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id","vendor_id","currency_code","company_id"]
    },{
      foreignKeyName: "invoices_purchase_order_id_vendor_id_currency_code_company_fkey"
      columns: ["purchase_order_id","vendor_id","currency_code","company_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id","vendor_id","currency_code","company_id"]
    },{
      foreignKeyName: "invoices_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"license_credentials": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"label": string,"license_id": string,"updated_at": string | null,"updated_by": string | null,"username": string | null,"vault_secret_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"label": string,"license_id": string,"updated_at"?: string | null,"updated_by"?: string | null,"username"?: string | null,"vault_secret_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"label"?: string,"license_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"username"?: string | null,"vault_secret_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "license_credentials_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "license_credentials_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "license_overview"
      referencedColumns: ["license_id"]
    },{
      foreignKeyName: "license_credentials_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "licenses"
      referencedColumns: ["id"]
    }
                  ]
                },"license_renewals": {
                  Row: {
                    "created_at": string,"created_by": string | null,"currency_code": string | null,"id": string,"license_id": string,"new_expiry_date": string,"notes": string | null,"previous_expiry_date": string,"purchase_order_id": string | null,"renewal_cost": number | null,"renewal_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"currency_code"?: string | null,"id"?: string,"license_id": string,"new_expiry_date": string,"notes"?: string | null,"previous_expiry_date": string,"purchase_order_id"?: string | null,"renewal_cost"?: number | null,"renewal_date": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"currency_code"?: string | null,"id"?: string,"license_id"?: string,"new_expiry_date"?: string,"notes"?: string | null,"previous_expiry_date"?: string,"purchase_order_id"?: string | null,"renewal_cost"?: number | null,"renewal_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "license_renewals_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "license_renewals_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "license_renewals_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "license_overview"
      referencedColumns: ["license_id"]
    },{
      foreignKeyName: "license_renewals_license_id_fkey"
      columns: ["license_id"]
isOneToOne: false
      referencedRelation: "licenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "license_renewals_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    }
                  ]
                },"licenses": {
                  Row: {
                    "client_reference": string | null,"created_at": string,"created_by": string | null,"credential_reference": string | null,"expiry_date": string | null,"id": string,"license_reference": string | null,"license_type": string,"notes": string | null,"owner_id": string | null,"product_id": string,"project_id": string | null,"purchase_order_item_id": string | null,"quantity_seats": number | null,"renewal_period_months": number | null,"renewal_terms": string | null,"start_date": string | null,"status": string,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_reference"?: string | null,"created_at"?: string,"created_by"?: string | null,"credential_reference"?: string | null,"expiry_date"?: string | null,"id"?: string,"license_reference"?: string | null,"license_type": string,"notes"?: string | null,"owner_id"?: string | null,"product_id": string,"project_id"?: string | null,"purchase_order_item_id"?: string | null,"quantity_seats"?: number | null,"renewal_period_months"?: number | null,"renewal_terms"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "client_reference"?: string | null,"created_at"?: string,"created_by"?: string | null,"credential_reference"?: string | null,"expiry_date"?: string | null,"id"?: string,"license_reference"?: string | null,"license_type"?: string,"notes"?: string | null,"owner_id"?: string | null,"product_id"?: string,"project_id"?: string | null,"purchase_order_item_id"?: string | null,"quantity_seats"?: number | null,"renewal_period_months"?: number | null,"renewal_terms"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "licenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "licenses_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "licenses_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "licenses_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "licenses_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "licenses_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "licenses_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "licenses_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"loaned_items": {
                  Row: {
                    "condition_note": string | null,"created_at": string,"created_by": string | null,"description": string,"id": string,"initiative_id": string,"quantity": number,"received_on": string,"return_due": string | null,"returned_on": string | null,"serial_number": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "condition_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"description": string,"id"?: string,"initiative_id": string,"quantity"?: number,"received_on": string,"return_due"?: string | null,"returned_on"?: string | null,"serial_number"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "condition_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"initiative_id"?: string,"quantity"?: number,"received_on"?: string,"return_due"?: string | null,"returned_on"?: string | null,"serial_number"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "loaned_items_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "loaned_items_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "loaned_items_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "loaned_items_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"milestone_dependencies": {
                  Row: {
                    "created_at": string,"created_by": string | null,"depends_on_id": string,"milestone_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"depends_on_id": string,"milestone_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"depends_on_id"?: string,"milestone_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestone_dependencies_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestone_dependencies_depends_on_id_fkey"
      columns: ["depends_on_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestone_dependencies_depends_on_id_fkey"
      columns: ["depends_on_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestone_dependencies_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestone_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestone_dependencies_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    }
                  ]
                },"milestone_templates": {
                  Row: {
                    "development_type": string,"evidence_required": boolean,"id": string,"sort_order": number,"stage_code": string | null,"title": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "development_type": string,"evidence_required"?: boolean,"id"?: string,"sort_order"?: number,"stage_code"?: string | null,"title": string,"weight"?: number
                  }
                  Update: {
                    "development_type"?: string,"evidence_required"?: boolean,"id"?: string,"sort_order"?: number,"stage_code"?: string | null,"title"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestone_templates_stage_code_fkey"
      columns: ["stage_code"]
isOneToOne: false
      referencedRelation: "dev_stages"
      referencedColumns: ["code"]
    }
                  ]
                },"milestones": {
                  Row: {
                    "actual_end": string | null,"baseline_end": string | null,"created_at": string,"created_by": string | null,"description": string | null,"evidence_required": boolean,"id": string,"initiative_id": string,"owner_id": string,"planned_end": string | null,"planned_start": string | null,"sort_order": number,"stage_code": string | null,"status": string,"status_note": string | null,"title": string,"updated_at": string | null,"updated_by": string | null,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_end"?: string | null,"baseline_end"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"evidence_required"?: boolean,"id"?: string,"initiative_id": string,"owner_id": string,"planned_end"?: string | null,"planned_start"?: string | null,"sort_order"?: number,"stage_code"?: string | null,"status"?: string,"status_note"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null,"weight"?: number
                  }
                  Update: {
                    "actual_end"?: string | null,"baseline_end"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"evidence_required"?: boolean,"id"?: string,"initiative_id"?: string,"owner_id"?: string,"planned_end"?: string | null,"planned_start"?: string | null,"sort_order"?: number,"stage_code"?: string | null,"status"?: string,"status_note"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestones_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestones_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "milestones_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestones_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestones_stage_code_fkey"
      columns: ["stage_code"]
isOneToOne: false
      referencedRelation: "dev_stages"
      referencedColumns: ["code"]
    }
                  ]
                },"ndas": {
                  Row: {
                    "company_id": string,"confidentiality_months": number | null,"counterparty_contact": string | null,"counterparty_name": string,"counterparty_signatory": string | null,"created_at": string,"created_by": string | null,"direction": string,"effective_date": string | null,"expiry_date": string | null,"governing_law": string | null,"id": string,"nda_number": string,"nda_type": string,"notes": string | null,"our_signatory": string | null,"owner_id": string | null,"project_id": string | null,"purpose": string,"requested_by": string | null,"signed_date": string | null,"status": string,"termination_date": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"confidentiality_months"?: number | null,"counterparty_contact"?: string | null,"counterparty_name": string,"counterparty_signatory"?: string | null,"created_at"?: string,"created_by"?: string | null,"direction": string,"effective_date"?: string | null,"expiry_date"?: string | null,"governing_law"?: string | null,"id"?: string,"nda_number"?: string,"nda_type": string,"notes"?: string | null,"our_signatory"?: string | null,"owner_id"?: string | null,"project_id"?: string | null,"purpose": string,"requested_by"?: string | null,"signed_date"?: string | null,"status"?: string,"termination_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"confidentiality_months"?: number | null,"counterparty_contact"?: string | null,"counterparty_name"?: string,"counterparty_signatory"?: string | null,"created_at"?: string,"created_by"?: string | null,"direction"?: string,"effective_date"?: string | null,"expiry_date"?: string | null,"governing_law"?: string | null,"id"?: string,"nda_number"?: string,"nda_type"?: string,"notes"?: string | null,"our_signatory"?: string | null,"owner_id"?: string | null,"project_id"?: string | null,"purpose"?: string,"requested_by"?: string | null,"signed_date"?: string | null,"status"?: string,"termination_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ndas_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ndas_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ndas_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ndas_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ndas_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ndas_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string | null,"id": string,"link_path": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link_path"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link_path"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"charge_bearer": string | null,"created_at": string,"created_by": string,"currency_code": string,"exchange_rate_date": string | null,"exchange_rate_to_base": number | null,"id": string,"invoice_id": string,"notes": string | null,"payer_company_id": string,"payment_date": string,"payment_method": string,"payment_reference": string | null,"remittance_info": string | null,"status": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"charge_bearer"?: string | null,"created_at"?: string,"created_by"?: string,"currency_code": string,"exchange_rate_date"?: string | null,"exchange_rate_to_base"?: number | null,"id"?: string,"invoice_id": string,"notes"?: string | null,"payer_company_id": string,"payment_date": string,"payment_method": string,"payment_reference"?: string | null,"remittance_info"?: string | null,"status"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"charge_bearer"?: string | null,"created_at"?: string,"created_by"?: string,"currency_code"?: string,"exchange_rate_date"?: string | null,"exchange_rate_to_base"?: number | null,"id"?: string,"invoice_id"?: string,"notes"?: string | null,"payer_company_id"?: string,"payment_date"?: string,"payment_method"?: string,"payment_reference"?: string | null,"remittance_info"?: string | null,"status"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_currency_code_fkey"
      columns: ["invoice_id","currency_code"]
isOneToOne: false
      referencedRelation: "invoice_balances"
      referencedColumns: ["invoice_id","currency_code"]
    },{
      foreignKeyName: "payments_invoice_id_currency_code_fkey"
      columns: ["invoice_id","currency_code"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","currency_code"]
    },{
      foreignKeyName: "payments_invoice_id_currency_code_fkey"
      columns: ["invoice_id","currency_code"]
isOneToOne: false
      referencedRelation: "spend_invoiced"
      referencedColumns: ["invoice_id","currency_code"]
    },{
      foreignKeyName: "payments_payer_company_id_fkey"
      columns: ["payer_company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "brand": string | null,"category_id": string,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_active": boolean,"minimum_stock": number | null,"model": string | null,"name": string,"part_number": string | null,"sku": string | null,"tracking_type": string,"unit_id": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"category_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"minimum_stock"?: number | null,"model"?: string | null,"name": string,"part_number"?: string | null,"sku"?: string | null,"tracking_type": string,"unit_id": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "brand"?: string | null,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"minimum_stock"?: number | null,"model"?: string | null,"name"?: string,"part_number"?: string | null,"sku"?: string | null,"tracking_type"?: string,"unit_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"department_id": string | null,"email": string,"full_name": string,"id": string,"is_active": boolean,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"project_members": {
                  Row: {
                    "added_at": string,"added_by": string | null,"project_id": string,"project_role": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"project_id": string,"project_role"?: string | null,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"project_id"?: string,"project_role"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_members_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "client_contract_date": string | null,"client_contract_number": string | null,"client_name": string | null,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"name": string,"project_code": string,"project_manager_id": string | null,"start_date": string | null,"status": string,"target_end_date": string | null,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_contract_date"?: string | null,"client_contract_number"?: string | null,"client_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name": string,"project_code": string,"project_manager_id"?: string | null,"start_date"?: string | null,"status"?: string,"target_end_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "client_contract_date"?: string | null,"client_contract_number"?: string | null,"client_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"project_code"?: string,"project_manager_id"?: string | null,"start_date"?: string | null,"status"?: string,"target_end_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_project_manager_id_fkey"
      columns: ["project_manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_order_items": {
                  Row: {
                    "category_id": string,"created_at": string,"created_by": string | null,"description": string,"discount_amount": number,"id": string,"line_no": number,"line_total": number | null,"product_id": string | null,"purchase_order_id": string,"purchase_request_item_id": string | null,"quantity_ordered": number,"requirement_item_id": string | null,"tracking_type": string,"unit_id": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"created_by"?: string | null,"description": string,"discount_amount"?: number,"id"?: string,"line_no": number,"line_total"?: never,"product_id"?: string | null,"purchase_order_id": string,"purchase_request_item_id"?: string | null,"quantity_ordered": number,"requirement_item_id"?: string | null,"tracking_type": string,"unit_id": string,"unit_price": number
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"discount_amount"?: number,"id"?: string,"line_no"?: number,"line_total"?: never,"product_id"?: string | null,"purchase_order_id"?: string,"purchase_request_item_id"?: string | null,"quantity_ordered"?: number,"requirement_item_id"?: string | null,"tracking_type"?: string,"unit_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_order_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_financial_summary"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_order_totals"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_request_item_id_fkey"
      columns: ["purchase_request_item_id"]
isOneToOne: true
      referencedRelation: "purchase_request_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_requirement_item_id_fkey"
      columns: ["requirement_item_id"]
isOneToOne: false
      referencedRelation: "requirement_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "company_id": string,"created_at": string,"created_by": string | null,"currency_code": string,"discount_amount": number,"exchange_rate_date": string | null,"exchange_rate_to_base": number | null,"expected_delivery_date": string | null,"id": string,"incoterm": string | null,"incoterm_place": string | null,"is_legacy": boolean,"issued_at": string | null,"issued_by": string | null,"notes": string | null,"other_costs": number,"payment_terms": string | null,"po_date": string,"po_number": string,"purchase_request_id": string | null,"ship_to": string | null,"ship_via": string | null,"shipping_amount": number,"status": string,"status_reason": string | null,"tax_amount": number,"updated_at": string | null,"updated_by": string | null,"vendor_id": string,"vendor_reference": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"created_by"?: string | null,"currency_code": string,"discount_amount"?: number,"exchange_rate_date"?: string | null,"exchange_rate_to_base"?: number | null,"expected_delivery_date"?: string | null,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"is_legacy"?: boolean,"issued_at"?: string | null,"issued_by"?: string | null,"notes"?: string | null,"other_costs"?: number,"payment_terms"?: string | null,"po_date": string,"po_number": string,"purchase_request_id"?: string | null,"ship_to"?: string | null,"ship_via"?: string | null,"shipping_amount"?: number,"status"?: string,"status_reason"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string,"vendor_reference"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"discount_amount"?: number,"exchange_rate_date"?: string | null,"exchange_rate_to_base"?: number | null,"expected_delivery_date"?: string | null,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"is_legacy"?: boolean,"issued_at"?: string | null,"issued_by"?: string | null,"notes"?: string | null,"other_costs"?: number,"payment_terms"?: string | null,"po_date"?: string,"po_number"?: string,"purchase_request_id"?: string | null,"ship_to"?: string | null,"ship_via"?: string | null,"shipping_amount"?: number,"status"?: string,"status_reason"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string,"vendor_reference"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "purchase_orders_issued_by_fkey"
      columns: ["issued_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_purchase_request_id_vendor_id_currency_cod_fkey"
      columns: ["purchase_request_id","vendor_id","currency_code","company_id"]
isOneToOne: false
      referencedRelation: "purchase_requests"
      referencedColumns: ["id","vendor_id","currency_code","company_id"]
    },{
      foreignKeyName: "purchase_orders_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_request_items": {
                  Row: {
                    "category_id": string,"created_at": string,"created_by": string | null,"description": string,"discount_amount": number,"id": string,"line_no": number,"line_total": number | null,"product_id": string | null,"purchase_request_id": string,"quantity": number,"quotation_item_id": string,"requirement_item_id": string | null,"unit_id": string,"unit_price": number,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"created_by"?: string | null,"description": string,"discount_amount"?: number,"id"?: string,"line_no": number,"line_total"?: never,"product_id"?: string | null,"purchase_request_id": string,"quantity": number,"quotation_item_id": string,"requirement_item_id"?: string | null,"unit_id": string,"unit_price": number,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"discount_amount"?: number,"id"?: string,"line_no"?: number,"line_total"?: never,"product_id"?: string | null,"purchase_request_id"?: string,"quantity"?: number,"quotation_item_id"?: string,"requirement_item_id"?: string | null,"unit_id"?: string,"unit_price"?: number,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_request_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_request_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_request_items_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_request_totals"
      referencedColumns: ["purchase_request_id"]
    },{
      foreignKeyName: "purchase_request_items_purchase_request_id_fkey"
      columns: ["purchase_request_id"]
isOneToOne: false
      referencedRelation: "purchase_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_request_items_quotation_item_id_fkey"
      columns: ["quotation_item_id"]
isOneToOne: false
      referencedRelation: "quotation_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_request_items_requirement_item_id_fkey"
      columns: ["requirement_item_id"]
isOneToOne: false
      referencedRelation: "requirement_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_request_items_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_requests": {
                  Row: {
                    "cancel_reason": string | null,"company_id": string,"created_at": string,"created_by": string,"currency_code": string,"discount_amount": number,"expired_quote_acknowledged": boolean,"id": string,"incoterm": string | null,"incoterm_place": string | null,"justification": string | null,"other_costs": number,"payment_terms": string | null,"pr_number": string | null,"quotation_id": string,"requirement_id": string,"revision": number,"selection_rationale": string | null,"shipping_amount": number,"status": string,"submitted_at": string | null,"submitted_by": string | null,"tax_amount": number,"updated_at": string | null,"updated_by": string | null,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"company_id": string,"created_at"?: string,"created_by"?: string,"currency_code": string,"discount_amount"?: number,"expired_quote_acknowledged"?: boolean,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"justification"?: string | null,"other_costs"?: number,"payment_terms"?: string | null,"pr_number"?: string | null,"quotation_id": string,"requirement_id": string,"revision"?: number,"selection_rationale"?: string | null,"shipping_amount"?: number,"status"?: string,"submitted_at"?: string | null,"submitted_by"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"company_id"?: string,"created_at"?: string,"created_by"?: string,"currency_code"?: string,"discount_amount"?: number,"expired_quote_acknowledged"?: boolean,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"justification"?: string | null,"other_costs"?: number,"payment_terms"?: string | null,"pr_number"?: string | null,"quotation_id"?: string,"requirement_id"?: string,"revision"?: number,"selection_rationale"?: string | null,"shipping_amount"?: number,"status"?: string,"submitted_at"?: string | null,"submitted_by"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_requests_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "purchase_requests_quotation_id_requirement_id_vendor_id_fkey"
      columns: ["quotation_id","requirement_id","vendor_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id","requirement_id","vendor_id"]
    },{
      foreignKeyName: "purchase_requests_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_requests_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_requests_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"quotation_items": {
                  Row: {
                    "category_id": string,"created_at": string,"created_by": string | null,"description": string,"discount_amount": number,"id": string,"line_no": number,"line_total": number | null,"product_id": string | null,"quantity": number,"quotation_id": string,"requirement_item_id": string | null,"specifications": string | null,"unit_id": string,"unit_price": number,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"created_by"?: string | null,"description": string,"discount_amount"?: number,"id"?: string,"line_no": number,"line_total"?: never,"product_id"?: string | null,"quantity": number,"quotation_id": string,"requirement_item_id"?: string | null,"specifications"?: string | null,"unit_id": string,"unit_price": number,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"discount_amount"?: number,"id"?: string,"line_no"?: number,"line_total"?: never,"product_id"?: string | null,"quantity"?: number,"quotation_id"?: string,"requirement_item_id"?: string | null,"specifications"?: string | null,"unit_id"?: string,"unit_price"?: number,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotation_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_technical_lines"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "quotation_items_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotation_totals"
      referencedColumns: ["quotation_id"]
    },{
      foreignKeyName: "quotation_items_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_requirement_item_id_fkey"
      columns: ["requirement_item_id"]
isOneToOne: false
      referencedRelation: "requirement_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"quotations": {
                  Row: {
                    "commercial_notes": string | null,"created_at": string,"created_by": string | null,"currency_code": string,"delivery_lead_time": string | null,"discount_amount": number,"id": string,"incoterm": string | null,"incoterm_place": string | null,"lead_time_days": number | null,"other_costs": number,"payment_terms": string | null,"quotation_date": string,"requirement_id": string,"revision_number": number,"rfq_id": string | null,"shipping_amount": number,"stated_total_amount": number | null,"status": string,"supersedes_quotation_id": string | null,"tax_amount": number,"updated_at": string | null,"updated_by": string | null,"valid_until": string | null,"vendor_id": string,"vendor_quotation_number": string | null,"vendor_sales_reference": string | null,"warranty_terms": string | null,"withdraw_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "commercial_notes"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code": string,"delivery_lead_time"?: string | null,"discount_amount"?: number,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"lead_time_days"?: number | null,"other_costs"?: number,"payment_terms"?: string | null,"quotation_date": string,"requirement_id": string,"revision_number"?: number,"rfq_id"?: string | null,"shipping_amount"?: number,"stated_total_amount"?: number | null,"status"?: string,"supersedes_quotation_id"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"valid_until"?: string | null,"vendor_id": string,"vendor_quotation_number"?: string | null,"vendor_sales_reference"?: string | null,"warranty_terms"?: string | null,"withdraw_reason"?: string | null
                  }
                  Update: {
                    "commercial_notes"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"delivery_lead_time"?: string | null,"discount_amount"?: number,"id"?: string,"incoterm"?: string | null,"incoterm_place"?: string | null,"lead_time_days"?: number | null,"other_costs"?: number,"payment_terms"?: string | null,"quotation_date"?: string,"requirement_id"?: string,"revision_number"?: number,"rfq_id"?: string | null,"shipping_amount"?: number,"stated_total_amount"?: number | null,"status"?: string,"supersedes_quotation_id"?: string | null,"tax_amount"?: number,"updated_at"?: string | null,"updated_by"?: string | null,"valid_until"?: string | null,"vendor_id"?: string,"vendor_quotation_number"?: string | null,"vendor_sales_reference"?: string | null,"warranty_terms"?: string | null,"withdraw_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "quotations_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_rfq_id_requirement_id_vendor_id_fkey"
      columns: ["rfq_id","requirement_id","vendor_id"]
isOneToOne: false
      referencedRelation: "rfqs"
      referencedColumns: ["id","requirement_id","vendor_id"]
    },{
      foreignKeyName: "quotations_supersedes_quotation_id_requirement_id_vendor_i_fkey"
      columns: ["supersedes_quotation_id","requirement_id","vendor_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id","requirement_id","vendor_id"]
    },{
      foreignKeyName: "quotations_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"requirement_items": {
                  Row: {
                    "cancel_reason": string | null,"category_id": string,"created_at": string,"created_by": string | null,"description": string,"id": string,"is_cancelled": boolean,"line_no": number,"preferred_brand": string | null,"preferred_model": string | null,"product_id": string | null,"quantity": number,"required_by_date": string | null,"requirement_id": string,"specifications": string | null,"unit_id": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"category_id": string,"created_at"?: string,"created_by"?: string | null,"description": string,"id"?: string,"is_cancelled"?: boolean,"line_no": number,"preferred_brand"?: string | null,"preferred_model"?: string | null,"product_id"?: string | null,"quantity": number,"required_by_date"?: string | null,"requirement_id": string,"specifications"?: string | null,"unit_id": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "cancel_reason"?: string | null,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"id"?: string,"is_cancelled"?: boolean,"line_no"?: number,"preferred_brand"?: string | null,"preferred_model"?: string | null,"product_id"?: string | null,"quantity"?: number,"required_by_date"?: string | null,"requirement_id"?: string,"specifications"?: string | null,"unit_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "requirement_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirement_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirement_items_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirement_items_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"requirements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"decision_comment": string | null,"description": string | null,"id": string,"is_internal": boolean,"justification": string | null,"no_review_reason": string | null,"priority": string,"procurement_owner_id": string | null,"project_id": string | null,"requested_by": string,"requesting_department_id": string | null,"required_by_date": string | null,"requirement_code": string | null,"status": string,"submitted_at": string | null,"technical_review_policy": (string)[] | null,"title": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"decision_comment"?: string | null,"description"?: string | null,"id"?: string,"is_internal"?: boolean,"justification"?: string | null,"no_review_reason"?: string | null,"priority"?: string,"procurement_owner_id"?: string | null,"project_id"?: string | null,"requested_by"?: string,"requesting_department_id"?: string | null,"required_by_date"?: string | null,"requirement_code"?: string | null,"status"?: string,"submitted_at"?: string | null,"technical_review_policy"?: (string)[] | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"decision_comment"?: string | null,"description"?: string | null,"id"?: string,"is_internal"?: boolean,"justification"?: string | null,"no_review_reason"?: string | null,"priority"?: string,"procurement_owner_id"?: string | null,"project_id"?: string | null,"requested_by"?: string,"requesting_department_id"?: string | null,"required_by_date"?: string | null,"requirement_code"?: string | null,"status"?: string,"submitted_at"?: string | null,"technical_review_policy"?: (string)[] | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "requirements_procurement_owner_id_fkey"
      columns: ["procurement_owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_requesting_department_id_fkey"
      columns: ["requesting_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"rfqs": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"notes": string | null,"requirement_id": string,"response_due_at": string | null,"rfq_number": string | null,"sent_at": string | null,"status": string,"updated_at": string | null,"updated_by": string | null,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"requirement_id": string,"response_due_at"?: string | null,"rfq_number"?: string | null,"sent_at"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"requirement_id"?: string,"response_due_at"?: string | null,"rfq_number"?: string | null,"sent_at"?: string | null,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rfqs_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rfqs_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "code": string,"description": string | null,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description"?: string | null,"name": string,"sort_order": number
                  }
                  Update: {
                    "code"?: string,"description"?: string | null,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"scenario_results": {
                  Row: {
                    "actual_result": string | null,"evaluator_id": string,"evidence_document_id": string | null,"id": string,"recorded_at": string,"remarks": string | null,"scenario_id": string,"session_id": string,"updated_at": string | null,"updated_by": string | null,"verdict": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_result"?: string | null,"evaluator_id"?: string,"evidence_document_id"?: string | null,"id"?: string,"recorded_at"?: string,"remarks"?: string | null,"scenario_id": string,"session_id": string,"updated_at"?: string | null,"updated_by"?: string | null,"verdict": string
                  }
                  Update: {
                    "actual_result"?: string | null,"evaluator_id"?: string,"evidence_document_id"?: string | null,"id"?: string,"recorded_at"?: string,"remarks"?: string | null,"scenario_id"?: string,"session_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"verdict"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scenario_results_evaluator_id_fkey"
      columns: ["evaluator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenario_results_evidence_document_id_fkey"
      columns: ["evidence_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenario_results_scenario_id_fkey"
      columns: ["scenario_id"]
isOneToOne: false
      referencedRelation: "scenario_latest"
      referencedColumns: ["scenario_id"]
    },{
      foreignKeyName: "scenario_results_scenario_id_fkey"
      columns: ["scenario_id"]
isOneToOne: false
      referencedRelation: "test_scenarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenario_results_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "dev_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenario_results_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "scenario_latest"
      referencedColumns: ["session_id"]
    }
                  ]
                },"shipment_items": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"notes": string | null,"purchase_order_item_id": string,"quantity_shipped": number,"shipment_id": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"purchase_order_item_id": string,"quantity_shipped": number,"shipment_id": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"purchase_order_item_id"?: string,"quantity_shipped"?: number,"shipment_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipment_items_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_line_progress"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "shipment_items_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "po_tracking"
      referencedColumns: ["purchase_order_item_id"]
    },{
      foreignKeyName: "shipment_items_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shipment_items_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"shipments": {
                  Row: {
                    "carrier": string | null,"chargeable_weight_kg": number | null,"client_contract_date": string | null,"client_contract_number": string | null,"consignee_name": string | null,"courier_or_forwarder": string | null,"created_at": string,"created_by": string,"delivered_at": string | null,"destination": string | null,"dimensions": string | null,"eta": string | null,"etd": string | null,"flight_or_vessel": string | null,"forwarder_vendor_id": string | null,"freight_terms": string | null,"goods_description": string | null,"gross_weight_kg": number | null,"hs_code": string | null,"id": string,"notes": string | null,"notify_party": string | null,"origin": string | null,"pieces": number | null,"port_of_discharge": string | null,"port_of_loading": string | null,"previous_shipment_id": string | null,"shipment_number": string,"shipper_name": string | null,"status": string,"target_ship_date": string | null,"tracking_number": string | null,"transport_mode": string | null,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "carrier"?: string | null,"chargeable_weight_kg"?: number | null,"client_contract_date"?: string | null,"client_contract_number"?: string | null,"consignee_name"?: string | null,"courier_or_forwarder"?: string | null,"created_at"?: string,"created_by"?: string,"delivered_at"?: string | null,"destination"?: string | null,"dimensions"?: string | null,"eta"?: string | null,"etd"?: string | null,"flight_or_vessel"?: string | null,"forwarder_vendor_id"?: string | null,"freight_terms"?: string | null,"goods_description"?: string | null,"gross_weight_kg"?: number | null,"hs_code"?: string | null,"id"?: string,"notes"?: string | null,"notify_party"?: string | null,"origin"?: string | null,"pieces"?: number | null,"port_of_discharge"?: string | null,"port_of_loading"?: string | null,"previous_shipment_id"?: string | null,"shipment_number"?: string,"shipper_name"?: string | null,"status"?: string,"target_ship_date"?: string | null,"tracking_number"?: string | null,"transport_mode"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "carrier"?: string | null,"chargeable_weight_kg"?: number | null,"client_contract_date"?: string | null,"client_contract_number"?: string | null,"consignee_name"?: string | null,"courier_or_forwarder"?: string | null,"created_at"?: string,"created_by"?: string,"delivered_at"?: string | null,"destination"?: string | null,"dimensions"?: string | null,"eta"?: string | null,"etd"?: string | null,"flight_or_vessel"?: string | null,"forwarder_vendor_id"?: string | null,"freight_terms"?: string | null,"goods_description"?: string | null,"gross_weight_kg"?: number | null,"hs_code"?: string | null,"id"?: string,"notes"?: string | null,"notify_party"?: string | null,"origin"?: string | null,"pieces"?: number | null,"port_of_discharge"?: string | null,"port_of_loading"?: string | null,"previous_shipment_id"?: string | null,"shipment_number"?: string,"shipper_name"?: string | null,"status"?: string,"target_ship_date"?: string | null,"tracking_number"?: string | null,"transport_mode"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shipments_forwarder_vendor_id_fkey"
      columns: ["forwarder_vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shipments_previous_shipment_id_fkey"
      columns: ["previous_shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_balances": {
                  Row: {
                    "location_id": string,"product_id": string,"quantity": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "location_id": string,"product_id": string,"quantity"?: number,"updated_at"?: string
                  }
                  Update: {
                    "location_id"?: string,"product_id"?: string,"quantity"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_balances_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_balances_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "asset_id": string | null,"created_at": string,"created_by": string | null,"currency_code": string | null,"goods_receipt_item_id": string | null,"id": string,"location_id": string,"movement_date": string,"movement_type": string,"notes": string | null,"pic_name": string | null,"product_id": string,"project_id": string | null,"quantity_delta": number,"reason": string | null,"reason_category": string | null,"stock_reservation_id": string | null,"transfer_group_id": string | null,"unit_cost": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string | null,"goods_receipt_item_id"?: string | null,"id"?: string,"location_id": string,"movement_date"?: string,"movement_type": string,"notes"?: string | null,"pic_name"?: string | null,"product_id": string,"project_id"?: string | null,"quantity_delta": number,"reason"?: string | null,"reason_category"?: string | null,"stock_reservation_id"?: string | null,"transfer_group_id"?: string | null,"unit_cost"?: number | null
                  }
                  Update: {
                    "asset_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string | null,"goods_receipt_item_id"?: string | null,"id"?: string,"location_id"?: string,"movement_date"?: string,"movement_type"?: string,"notes"?: string | null,"pic_name"?: string | null,"product_id"?: string,"project_id"?: string | null,"quantity_delta"?: number,"reason"?: string | null,"reason_category"?: string | null,"stock_reservation_id"?: string | null,"transfer_group_id"?: string | null,"unit_cost"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "stock_movements_goods_receipt_item_id_fkey"
      columns: ["goods_receipt_item_id"]
isOneToOne: false
      referencedRelation: "goods_receipt_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_stock_reservation_id_fkey"
      columns: ["stock_reservation_id"]
isOneToOne: false
      referencedRelation: "stock_reservations"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_reservations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"location_id": string,"notes": string | null,"product_id": string,"project_id": string,"quantity": number,"quantity_issued": number,"status": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"location_id": string,"notes"?: string | null,"product_id": string,"project_id": string,"quantity": number,"quantity_issued"?: number,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"location_id"?: string,"notes"?: string | null,"product_id"?: string,"project_id"?: string,"quantity"?: number,"quantity_issued"?: number,"status"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_reservations_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_reservations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_reservations_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"technical_reviews": {
                  Row: {
                    "created_at": string,"created_by": string | null,"decided_at": string | null,"department": string,"id": string,"quotation_id": string | null,"required_changes": string | null,"requirement_id": string,"reviewer_id": string | null,"specification_gaps": string | null,"status": string,"technical_notes": string | null,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"department": string,"id"?: string,"quotation_id"?: string | null,"required_changes"?: string | null,"requirement_id": string,"reviewer_id"?: string | null,"specification_gaps"?: string | null,"status"?: string,"technical_notes"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"department"?: string,"id"?: string,"quotation_id"?: string | null,"required_changes"?: string | null,"requirement_id"?: string,"reviewer_id"?: string | null,"specification_gaps"?: string | null,"status"?: string,"technical_notes"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "technical_reviews_quotation_id_requirement_id_fkey"
      columns: ["quotation_id","requirement_id"]
isOneToOne: false
      referencedRelation: "quotation_technical_lines"
      referencedColumns: ["quotation_id","requirement_id"]
    },{
      foreignKeyName: "technical_reviews_quotation_id_requirement_id_fkey"
      columns: ["quotation_id","requirement_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id","requirement_id"]
    },{
      foreignKeyName: "technical_reviews_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "technical_reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"technology_categories": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "technology_categories_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"test_scenarios": {
                  Row: {
                    "created_at": string,"created_by": string | null,"criterion_group": string | null,"expected_result": string,"id": string,"initiative_id": string,"is_mandatory": boolean,"ref": string,"requirement_text": string | null,"retired_reason": string | null,"status": string,"title": string,"updated_at": string | null,"updated_by": string | null,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"criterion_group"?: string | null,"expected_result": string,"id"?: string,"initiative_id": string,"is_mandatory"?: boolean,"ref"?: string,"requirement_text"?: string | null,"retired_reason"?: string | null,"status"?: string,"title": string,"updated_at"?: string | null,"updated_by"?: string | null,"weight"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"criterion_group"?: string | null,"expected_result"?: string,"id"?: string,"initiative_id"?: string,"is_mandatory"?: boolean,"ref"?: string,"requirement_text"?: string | null,"retired_reason"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "test_scenarios_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "test_scenarios_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "test_scenarios_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    }
                  ]
                },"units": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "granted_at": string,"granted_by": string | null,"role_code": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by"?: string | null,"role_code": string,"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string | null,"role_code"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_role_code_fkey"
      columns: ["role_code"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_bank_accounts": {
                  Row: {
                    "account_name": string,"account_number": string,"bank_address": string | null,"bank_name": string,"created_at": string,"created_by": string | null,"currency_code": string,"id": string,"is_active": boolean,"swift_code": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_name": string,"account_number": string,"bank_address"?: string | null,"bank_name": string,"created_at"?: string,"created_by"?: string | null,"currency_code": string,"id"?: string,"is_active"?: boolean,"swift_code"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string
                  }
                  Update: {
                    "account_name"?: string,"account_number"?: string,"bank_address"?: string | null,"bank_name"?: string,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"id"?: string,"is_active"?: boolean,"swift_code"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_bank_accounts_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "vendor_bank_accounts_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_categories": {
                  Row: {
                    "category_id": string,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"vendor_id": string
                  }
                  Update: {
                    "category_id"?: string,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_categories_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_contacts": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"id": string,"is_primary": boolean,"job_title": string | null,"name": string,"notes": string | null,"phone": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"is_primary"?: boolean,"job_title"?: string | null,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"is_primary"?: boolean,"job_title"?: string | null,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_contacts_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_locations": {
                  Row: {
                    "address": string | null,"country_code": string | null,"created_at": string,"created_by": string | null,"id": string,"location_type": string,"name": string,"phone": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"country_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"location_type": string,"name": string,"phone"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string
                  }
                  Update: {
                    "address"?: string | null,"country_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"location_type"?: string,"name"?: string,"phone"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_locations_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"vendor_products": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"notes": string | null,"product_id": string,"updated_at": string | null,"updated_by": string | null,"vendor_id": string,"vendor_part_number": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"notes"?: string | null,"product_id": string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id": string,"vendor_part_number"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"notes"?: string | null,"product_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_id"?: string,"vendor_part_number"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_products_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "address": string | null,"country_code": string | null,"created_at": string,"created_by": string | null,"default_currency_code": string | null,"email": string | null,"id": string,"legal_name": string | null,"name": string,"notes": string | null,"payment_terms": string | null,"phone": string | null,"status": string,"tax_id": string | null,"updated_at": string | null,"updated_by": string | null,"vendor_code": string,"vendor_type": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"country_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_currency_code"?: string | null,"email"?: string | null,"id"?: string,"legal_name"?: string | null,"name": string,"notes"?: string | null,"payment_terms"?: string | null,"phone"?: string | null,"status"?: string,"tax_id"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_code": string,"vendor_type": string,"website"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"country_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_currency_code"?: string | null,"email"?: string | null,"id"?: string,"legal_name"?: string | null,"name"?: string,"notes"?: string | null,"payment_terms"?: string | null,"phone"?: string | null,"status"?: string,"tax_id"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"vendor_code"?: string,"vendor_type"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_default_currency_code_fkey"
      columns: ["default_currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            "initiative_progress": {
                  Row: {
                    "initiative_id": string,"mandatory_failing": number | null,"mandatory_not_tested": number | null,"mandatory_partial": number | null,"mandatory_passed": number | null,"mandatory_total": number | null,"milestone_weight_done": number | null,"milestone_weight_planned": number | null,"milestones_done": number | null,"milestones_planned": number | null,"next_milestone_id": string | null,"open_critical_high": number | null,"open_issues": number | null,"overdue_milestones": number | null,"overdue_tasks": number | null,"tasks_blocked": number | null,"tasks_done": number | null,"tasks_total": number | null,"weighted_pass_rate": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "initiative_id"?: string | null,"mandatory_failing"?: never,"mandatory_not_tested"?: never,"mandatory_partial"?: never,"mandatory_passed"?: never,"mandatory_total"?: never,"milestone_weight_done"?: never,"milestone_weight_planned"?: never,"milestones_done"?: never,"milestones_planned"?: never,"next_milestone_id"?: never,"open_critical_high"?: never,"open_issues"?: never,"overdue_milestones"?: never,"overdue_tasks"?: never,"tasks_blocked"?: never,"tasks_done"?: never,"tasks_total"?: never,"weighted_pass_rate"?: never
                         }
                        Update: {
                           "initiative_id"?: string | null,"mandatory_failing"?: never,"mandatory_not_tested"?: never,"mandatory_partial"?: never,"mandatory_passed"?: never,"mandatory_total"?: never,"milestone_weight_done"?: never,"milestone_weight_planned"?: never,"milestones_done"?: never,"milestones_planned"?: never,"next_milestone_id"?: never,"open_critical_high"?: never,"open_issues"?: never,"overdue_milestones"?: never,"overdue_tasks"?: never,"tasks_blocked"?: never,"tasks_done"?: never,"tasks_total"?: never,"weighted_pass_rate"?: never
                         }
                        Relationships: [
                    
                  ]
                },"invoice_balances": {
                  Row: {
                    "currency_code": string,"invoice_id": string,"is_overdue": boolean | null,"outstanding_amount": number | null,"paid_amount": number | null,"payable_amount": number | null,"payment_state": string | null,"purchase_order_id": string | null,"shipment_id": string | null,"status": string,"vendor_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "invoices_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "invoices_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"license_overview": {
                  Row: {
                    "days_to_expiry": number | null,"expiry_date": string | null,"expiry_state": string | null,"license_id": string,"license_type": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                           "days_to_expiry"?: never,"expiry_date"?: string | null,"expiry_state"?: never,"license_id"?: string | null,"license_type"?: string | null,"status"?: string | null
                         }
                        Update: {
                           "days_to_expiry"?: never,"expiry_date"?: string | null,"expiry_state"?: never,"license_id"?: string | null,"license_type"?: string | null,"status"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"milestone_overview": {
                  Row: {
                    "actual_end": string | null,"baseline_end": string | null,"blocked_by": number | null,"evidence_required": boolean,"id": string,"initiative_id": string,"initiative_status": string,"is_overdue": boolean | null,"owner_id": string,"planned_end": string | null,"planned_start": string | null,"slip_days": number | null,"sort_order": number,"stage_code": string | null,"status": string,"status_note": string | null,"title": string,"weight": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "milestones_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "milestones_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestones_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "milestones_stage_code_fkey"
      columns: ["stage_code"]
isOneToOne: false
      referencedRelation: "dev_stages"
      referencedColumns: ["code"]
    }
                  ]
                },"po_financial_summary": {
                  Row: {
                    "currency_code": string,"invoice_count": number | null,"invoiced_net": number | null,"not_invoiced": number | null,"outstanding": number | null,"paid": number | null,"purchase_order_id": string,"total": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"po_line_progress": {
                  Row: {
                    "description": string,"line_no": number,"po_number": string,"po_status": string,"project_id": string | null,"purchase_order_id": string,"purchase_order_item_id": string,"quantity_accepted": number | null,"quantity_open": number | null,"quantity_ordered": number,"quantity_pending_inspection": number | null,"quantity_receivable": number | null,"quantity_rejected": number | null,"quantity_shipped": number | null,"received_state": string | null,"requirement_id": string | null,"tracking_type": string,"unit_code": string,"vendor_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_requests_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"po_tracking": {
                  Row: {
                    "description": string,"expected_delivery_date": string | null,"issued_at": string | null,"line_no": number,"po_date": string,"po_number": string,"project_code": string | null,"project_id": string | null,"project_name": string | null,"purchase_order_id": string,"purchase_order_item_id": string,"quantity_ordered": number,"requirement_code": string | null,"requirement_id": string | null,"requirement_title": string | null,"status": string,"tracking_type": string,"unit_code": string,"vendor_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_requests_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_order_totals": {
                  Row: {
                    "currency_code": string,"line_count": number | null,"purchase_order_id": string,"subtotal": number | null,"total": number | null,"total_base": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"purchase_request_totals": {
                  Row: {
                    "currency_code": string,"line_count": number | null,"purchase_request_id": string,"subtotal": number | null,"total": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_requests_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"quotation_technical_lines": {
                  Row: {
                    "description": string,"line_no": number,"product_name": string | null,"quantity": number,"quotation_id": string,"quotation_status": string,"requirement_id": string,"requirement_item_id": string | null,"revision_number": number,"specifications": string | null,"unit_code": string,"vendor_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "quotation_items_requirement_item_id_fkey"
      columns: ["requirement_item_id"]
isOneToOne: false
      referencedRelation: "requirement_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
      referencedColumns: ["id"]
    }
                  ]
                },"quotation_totals": {
                  Row: {
                    "currency_code": string,"is_expired": boolean | null,"line_count": number | null,"quotation_id": string,"stated_total_amount": number | null,"subtotal": number | null,"total": number | null,"total_mismatch": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "quotations_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"scenario_latest": {
                  Row: {
                    "criterion_group": string | null,"held_at": string | null,"initiative_id": string,"is_mandatory": boolean,"ref": string,"scenario_id": string,"session_id": string | null,"title": string,"verdict": string | null,"weight": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "test_scenarios_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiative_progress"
      referencedColumns: ["initiative_id"]
    },{
      foreignKeyName: "test_scenarios_initiative_id_fkey"
      columns: ["initiative_id"]
isOneToOne: false
      referencedRelation: "initiatives"
      referencedColumns: ["id"]
    }
                  ]
                },"spend_committed": {
                  Row: {
                    "amount": number | null,"amount_base": number | null,"company_id": string,"currency_code": string,"po_number": string,"project_id": string | null,"purchase_order_id": string,"spend_date": string,"status": string,"vendor_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "purchase_orders_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"spend_invoiced": {
                  Row: {
                    "amount": number | null,"amount_base": number | null,"company_id": string,"currency_code": string,"invoice_id": string,"project_id": string | null,"purchase_order_id": string | null,"shipment_id": string | null,"spend_date": string,"vendor_id": string,"vendor_invoice_number": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "invoices_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "invoices_purchase_order_id_vendor_id_currency_code_company_fkey"
      columns: ["purchase_order_id","vendor_id","currency_code","company_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id","vendor_id","currency_code","company_id"]
    },{
      foreignKeyName: "invoices_purchase_order_id_vendor_id_currency_code_company_fkey"
      columns: ["purchase_order_id","vendor_id","currency_code","company_id"]
isOneToOne: false
      referencedRelation: "spend_committed"
      referencedColumns: ["purchase_order_id","vendor_id","currency_code","company_id"]
    },{
      foreignKeyName: "invoices_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"spend_paid": {
                  Row: {
                    "amount": number,"amount_base": number | null,"company_id": string,"currency_code": string,"invoice_id": string,"payment_id": string,"project_id": string | null,"purchase_order_id": string | null,"shipment_id": string | null,"spend_date": string,"vendor_id": string,"vendor_invoice_number": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "invoices_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_payer_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_on_hand": {
                  Row: {
                    "available": number | null,"location_code": string,"location_id": string,"location_name": string,"low_stock": boolean | null,"minimum_stock": number | null,"on_hand": number,"product_id": string,"product_name": string,"reserved": number | null,"sku": string | null,"tracking_type": string,"unit_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "stock_balances_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "inventory_locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_balances_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_requirement":
{ Args: { "p_id": string,"p_no_review_reason"?: string,"p_owner_id"?: string,"p_reviewers": (string)[] }; Returns: undefined
                           },
"adjust_stock":
{ Args: { "p_asset_ids": (string)[],"p_direction": string,"p_location_id": string,"p_product_id": string,"p_quantity": number,"p_reason": string,"p_reason_category": string,"p_serials": (string)[] }; Returns: undefined
                           },
"amend_scenario_result":
{ Args: { "p_actual_result": string,"p_reason": string,"p_result_id": string,"p_verdict": string }; Returns: undefined
                           },
"cancel_invoice":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_purchase_order":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_purchase_request":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_requirement":
{ Args: { "p_comment": string,"p_id": string }; Returns: undefined
                           },
"close_purchase_order":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"complete_inspection":
{ Args: { "p_lines": Json,"p_receipt_id": string }; Returns: undefined
                           },
"complete_requirement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"confirm_document_upload":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"create_dev_session":
{ Args: { "p_initiative_id": string,"p_location"?: string,"p_meeting_url"?: string,"p_milestone_id"?: string,"p_objectives"?: string,"p_occurred_at": string,"p_session_type": string,"p_title": string,"p_vendor_id"?: string }; Returns: string
                           },
"create_document_link":
{ Args: { "p_access_class": string,"p_parent_id": string,"p_parent_type": string,"p_title": string,"p_url": string }; Returns: string
                           },
"create_document_upload":
{ Args: { "p_document_type": string,"p_file_name": string,"p_file_size": number,"p_mime_type": string,"p_parent_id": string,"p_parent_type": string }; Returns: {
              "document_id": string,"storage_path": string
            }[]
                           },
"create_initiative":
{ Args: { "p_business_objective": string,"p_department_id"?: string,"p_description"?: string,"p_development_type": string,"p_is_restricted"?: boolean,"p_priority"?: string,"p_project_owner_id"?: string,"p_rnd_owner_id"?: string,"p_start_date"?: string,"p_target_completion_date"?: string,"p_technical_pic_id"?: string,"p_technology_category_id"?: string,"p_template_ids"?: (string)[],"p_title": string }; Returns: string
                           },
"create_purchase_request":
{ Args: { "p_company_id": string,"p_lines": Json,"p_quotation_id": string }; Returns: string
                           },
"create_quotation_revision":
{ Args: { "p_id": string }; Returns: string
                           },
"decide_acceptance":
{ Args: { "p_conditions"?: string,"p_decision": string,"p_document_id"?: string,"p_id": string,"p_reason"?: string }; Returns: string
                           },
"decide_technical_review":
{ Args: { "p_decision": string,"p_id": string,"p_required_changes"?: string,"p_specification_gaps"?: string,"p_technical_notes"?: string }; Returns: undefined
                           },
"evaluate_session":
{ Args: { "p_id": string,"p_summary": string }; Returns: undefined
                           },
"find_similar_vendors":
{ Args: { "p_name": string }; Returns: {
              "id": string,"name": string,"score": number,"vendor_code": string
            }[]
                           },
"import_batch":
{ Args: { "p_apply"?: boolean,"p_files": Json }; Returns: Json
                           },
"initiative_readiness":
{ Args: { "p_id": string }; Returns: Json
                           },
"issue_stock":
{ Args: { "p_asset_ids": (string)[],"p_location_id": string,"p_notes": string,"p_pic_name": string,"p_product_id": string,"p_project_id": string,"p_quantity": number }; Returns: undefined
                           },
"move_initiative_stage":
{ Args: { "p_id": string,"p_reason"?: string,"p_stage": string }; Returns: undefined
                           },
"recall_purchase_request":
{ Args: { "p_id": string }; Returns: undefined
                           },
"record_forwarder_invoice":
{ Args: { "p_company_id": string,"p_currency_code": string,"p_due_date": string,"p_invoice_date": string,"p_notes": string,"p_other_charges": number,"p_shipment_id": string,"p_subtotal": number,"p_tax_amount": number,"p_total_amount": number,"p_vendor_invoice_number": string,"p_withholding_tax_amount": number }; Returns: string
                           },
"record_goods_arrival":
{ Args: { "p_lines": Json,"p_notes": string,"p_purchase_order_id": string,"p_receipt_type": string,"p_received_at": string,"p_received_by": string,"p_shipment_id": string }; Returns: string
                           },
"record_handover":
{ Args: { "p_department_id"?: string,"p_handover_date": string,"p_id": string,"p_note"?: string,"p_project_id"?: string,"p_recipient_name"?: string,"p_recipient_type": string }; Returns: string
                           },
"record_invoice":
{ Args: { "p_down_payment_deducted": number,"p_due_date": string,"p_invoice_date": string,"p_invoice_type": string,"p_notes": string,"p_other_charges": number,"p_purchase_order_id": string,"p_subtotal": number,"p_tax_amount": number,"p_total_amount": number,"p_vendor_invoice_number": string,"p_withholding_tax_amount": number }; Returns: string
                           },
"record_payment":
{ Args: { "p_amount": number,"p_charge_bearer": string,"p_exchange_rate_date": string,"p_exchange_rate_to_base": number,"p_invoice_id": string,"p_notes": string,"p_payer_company_id": string,"p_payment_date": string,"p_payment_method": string,"p_payment_reference": string,"p_remittance_info": string }; Returns: string
                           },
"record_rejection":
{ Args: { "p_approver_id": string,"p_comment": string,"p_decided_on": string,"p_pr_id": string }; Returns: undefined
                           },
"record_signed_po":
{ Args: { "p_approver_id": string,"p_decided_on": string,"p_document_id": string,"p_po_date": string,"p_po_number": string,"p_pr_id": string }; Returns: string
                           },
"reject_requirement":
{ Args: { "p_comment": string,"p_id": string }; Returns: undefined
                           },
"release_reservation":
{ Args: { "p_id": string }; Returns: undefined
                           },
"remove_unused_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"renew_license":
{ Args: { "p_currency_code": string,"p_license_id": string,"p_new_expiry_date": string,"p_notes": string,"p_purchase_order_id": string,"p_renewal_cost": number,"p_renewal_date": string }; Returns: string
                           },
"replan_milestone":
{ Args: { "p_id": string,"p_planned_end": string,"p_planned_start": string,"p_reason"?: string }; Returns: undefined
                           },
"request_acceptance":
{ Args: { "p_id": string,"p_note"?: string }; Returns: undefined
                           },
"request_technical_review":
{ Args: { "p_department": string,"p_quotation_id"?: string,"p_requirement_id": string }; Returns: string
                           },
"reserve_stock":
{ Args: { "p_location_id": string,"p_notes": string,"p_product_id": string,"p_project_id": string,"p_quantity": number }; Returns: string
                           },
"return_stock":
{ Args: { "p_asset_ids": (string)[],"p_location_id": string,"p_notes": string,"p_product_id": string,"p_project_id": string,"p_quantity": number }; Returns: undefined
                           },
"reveal_license_credential":
{ Args: { "p_id": string }; Returns: string
                           },
"revise_purchase_request":
{ Args: { "p_id": string }; Returns: undefined
                           },
"risk_occurred":
{ Args: { "p_risk_id": string,"p_title"?: string }; Returns: string
                           },
"save_license_credential":
{ Args: { "p_id": string,"p_label": string,"p_license_id": string,"p_secret": string,"p_username": string }; Returns: string
                           },
"send_rfq":
{ Args: { "p_id": string }; Returns: string
                           },
"set_action_item_status":
{ Args: { "p_id": string,"p_notes"?: string,"p_status": string }; Returns: undefined
                           },
"set_dev_session_status":
{ Args: { "p_id": string,"p_reason"?: string,"p_status": string }; Returns: undefined
                           },
"set_document_relations":
{ Args: { "p_description"?: string,"p_id": string,"p_related_action_item_id"?: string,"p_related_issue_id"?: string,"p_related_milestone_id"?: string,"p_supersedes_id"?: string }; Returns: undefined
                           },
"set_initiative_status":
{ Args: { "p_completion_date"?: string,"p_id": string,"p_outcome"?: string,"p_outcome_notes"?: string,"p_reason"?: string,"p_status": string }; Returns: undefined
                           },
"set_milestone_status":
{ Args: { "p_actual_end"?: string,"p_id": string,"p_note"?: string,"p_status": string }; Returns: string
                           },
"set_purchase_request_line":
{ Args: { "p_pr_id": string,"p_quantity": number,"p_quotation_item_id": string }; Returns: undefined
                           },
"set_rfq_outcome":
{ Args: { "p_id": string,"p_status": string }; Returns: undefined
                           },
"submit_purchase_request":
{ Args: { "p_id": string }; Returns: string
                           },
"submit_requirement":
{ Args: { "p_id": string }; Returns: string
                           },
"transfer_stock":
{ Args: { "p_asset_ids": (string)[],"p_from_location_id": string,"p_notes": string,"p_product_id": string,"p_quantity": number,"p_to_location_id": string }; Returns: undefined
                           },
"update_my_name":
{ Args: { "p_full_name": string }; Returns: undefined
                           },
"user_access_state":
{ Args: Record<PropertyKey, never>; Returns: {
              "invite_pending": boolean,"signed_in": boolean,"user_id": string
            }[]
                           },
"void_goods_receipt":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"void_payment":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"withdraw_document":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"withdraw_quotation":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
