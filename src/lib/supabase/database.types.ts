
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
            "audit_logs": {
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
                    "access_class": string,"created_at": string,"created_by": string | null,"document_date": string | null,"document_number": string | null,"document_type": string,"file_name": string,"file_size": number,"id": string,"mime_type": string,"project_id": string | null,"requirement_id": string | null,"status": string,"storage_path": string,"supersedes_document_id": string | null,"vendor_id": string | null,"version": number,"withdraw_reason": string | null,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_class": string,"created_at"?: string,"created_by"?: string | null,"document_date"?: string | null,"document_number"?: string | null,"document_type": string,"file_name": string,"file_size": number,"id"?: string,"mime_type": string,"project_id"?: string | null,"requirement_id"?: string | null,"status"?: string,"storage_path": string,"supersedes_document_id"?: string | null,"vendor_id"?: string | null,"version"?: number,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "access_class"?: string,"created_at"?: string,"created_by"?: string | null,"document_date"?: string | null,"document_number"?: string | null,"document_type"?: string,"file_name"?: string,"file_size"?: number,"id"?: string,"mime_type"?: string,"project_id"?: string | null,"requirement_id"?: string | null,"status"?: string,"storage_path"?: string,"supersedes_document_id"?: string | null,"vendor_id"?: string | null,"version"?: number,"withdraw_reason"?: string | null,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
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
      foreignKeyName: "documents_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "requirements"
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
                    "created_at": string,"created_by": string | null,"decision_comment": string | null,"description": string | null,"id": string,"is_internal": boolean,"justification": string | null,"priority": string,"procurement_owner_id": string | null,"project_id": string | null,"requested_by": string,"requesting_department_id": string | null,"required_by_date": string | null,"requirement_code": string | null,"status": string,"submitted_at": string | null,"technical_review_policy": string | null,"title": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"decision_comment"?: string | null,"description"?: string | null,"id"?: string,"is_internal"?: boolean,"justification"?: string | null,"priority"?: string,"procurement_owner_id"?: string | null,"project_id"?: string | null,"requested_by"?: string,"requesting_department_id"?: string | null,"required_by_date"?: string | null,"requirement_code"?: string | null,"status"?: string,"submitted_at"?: string | null,"technical_review_policy"?: string | null,"title": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"decision_comment"?: string | null,"description"?: string | null,"id"?: string,"is_internal"?: boolean,"justification"?: string | null,"priority"?: string,"procurement_owner_id"?: string | null,"project_id"?: string | null,"requested_by"?: string,"requesting_department_id"?: string | null,"required_by_date"?: string | null,"requirement_code"?: string | null,"status"?: string,"submitted_at"?: string | null,"technical_review_policy"?: string | null,"title"?: string,"updated_at"?: string | null,"updated_by"?: string | null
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
            [_ in never]: never
          }
          Functions: {
            "accept_requirement":
{ Args: { "p_id": string,"p_owner_id"?: string,"p_review_policy": string }; Returns: undefined
                           },
"cancel_requirement":
{ Args: { "p_comment": string,"p_id": string }; Returns: undefined
                           },
"complete_requirement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"confirm_document_upload":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"create_document_upload":
{ Args: { "p_document_type": string,"p_file_name": string,"p_file_size": number,"p_mime_type": string,"p_parent_id": string,"p_parent_type": string }; Returns: {
              "document_id": string,"storage_path": string
            }[]
                           },
"find_similar_vendors":
{ Args: { "p_name": string }; Returns: {
              "id": string,"name": string,"score": number,"vendor_code": string
            }[]
                           },
"reject_requirement":
{ Args: { "p_comment": string,"p_id": string }; Returns: undefined
                           },
"submit_requirement":
{ Args: { "p_id": string }; Returns: string
                           },
"withdraw_document":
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
