export interface paths {
    "/auth/signup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Register a new company and its first company administrator
         * @description Public self-registration. Always creates a new organization and role admin; clients cannot choose a role or an existing organization. The company, user and refresh session commit atomically. Email is globally unique without case sensitivity; duplicate emails return 409 without leaving a company or issuing cookies. Company names need not be unique. Returns a session like login plus the created company. Limited to five attempts per IP per minute per process, separately from login. Requires same-origin JSON browser requests.
         */
        post: operations["signup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Authenticate an existing user
         * @description Returns a 15-minute access JWT in JSON and a seven-day opaque refresh token in an HttpOnly, SameSite=Strict cookie scoped to /api/v1/auth. Secure is enabled in DEV/PROD. Supports same-origin browsers; CORS is not enabled. Limited to ten attempts per IP per minute per process.
         */
        post: operations["login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Rotate the current session tokens
         * @description Atomically replaces the refresh token and issues a new access JWT. Reusing an old token revokes the entire family, including its access tokens. Clients must serialize refresh requests. Returns the same JSON and cookie shape as login.
         */
        post: operations["refresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Revoke the current session and clear its cookie
         * @description Revokes the entire refresh family and immediately invalidates its access JWTs. Other sessions remain active. Older rotated cookies are accepted. Unknown or already logged-out well-formed refresh tokens also return 204.
         */
        post: operations["logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List users visible to a company or global administrator
         * @description Company admin sees only their company's users and totals. Global super_admin sees every organization by default. All filters combine. Unknown/repeated query parameters return 400. Rows and total use one repeatable-read snapshot; ordering is createdAt DESC, id DESC. Response is not cacheable and never contains password hashes.
         */
        get: operations["listUsers"];
        put?: never;
        /**
         * Create a user as a company or global administrator
         * @description Company admin creates only within their organization and cannot assign super_admin. Global super_admin may select any organization and assign any role. Omitted organizationId defaults to the actor's associated organization. Passwords are preserved and hashed with scrypt. Email is trimmed/lowercased and globally unique without case sensitivity. Responses and logs never include passwords or password hashes. Response is not cacheable.
         */
        post: operations["createUser"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/users/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get the current authenticated user
         * @description Validates the access JWT and its active session in PostgreSQL. Returns current user details and role; password hashes and refresh tokens are never returned. Response is not cacheable.
         */
        get: operations["getCurrentUser"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shipments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List shipments in the current organization
         * @description Global super_admin sees all organizations by default and may select organizationId. Available to all authenticated roles. Ordered by createdAt DESC, id DESC. Status and reference filters are combined; reference matching is exact and case-sensitive.
         */
        get: operations["listShipments"];
        put?: never;
        /**
         * Create a draft shipment in the current organization
         * @description Requires super_admin, admin or dispatcher. Locations must be shared or owned by the current organization. super_admin may select organizationId; creator and DRAFT status are server-assigned. The shipment and its creation event are saved atomically.
         */
        post: operations["createShipment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shipments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get a shipment in the current organization
         * @description Foreign and missing shipments return 404 for company roles; super_admin may access foreign shipments.
         */
        get: operations["getShipment"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Partially update a shipment in the current organization
         * @description Requires super_admin, admin or dispatcher. Omitted fields are preserved. Status transitions are DRAFT to PLANNED to IN_PROGRESS to COMPLETED; cancellation is allowed from a non-terminal status. Completion requires at least one non-cancelled leg and all such legs completed. Status events are saved atomically. Repeating the current status adds no duplicate event. Planning requires a connected non-cancelled route with matching shipment endpoints and non-decreasing known planned times. Route validity is preserved by later updates; incomplete drafts and cancellation remain allowed.
         */
        patch: operations["updateShipment"];
        trace?: never;
    };
    "/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List shared locations and locations of the current organization
         * @description Global super_admin sees all organizations by default and may select organizationId. Available to all authenticated roles. Filters are combined with tenant visibility. Ordered by createdAt DESC, id DESC. Country and IATA codes are normalized to uppercase; city matches exactly without case sensitivity.
         */
        get: operations["listLocations"];
        put?: never;
        /**
         * Create a location in the current organization
         * @description Requires super_admin, admin or dispatcher. Country and IATA codes are trimmed and uppercased. Non-null IATA codes are allowed only for airports and must be unique within the organization. Only super_admin may select organizationId; shared creation is not supported.
         */
        post: operations["createLocation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/carriers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List shared carriers and carriers of the current organization
         * @description Global super_admin sees all organizations by default and may select organizationId. Available to all authenticated roles. The transport filter applies to both shared and owned carriers. Ordered by createdAt DESC, id DESC. Responses are not cacheable.
         */
        get: operations["listCarriers"];
        put?: never;
        /**
         * Create a carrier in the current organization
         * @description Requires super_admin, admin or dispatcher. Each carrier supports one transport mode. Name is trimmed; duplicate names are allowed. Organization is assigned by the server. Shared carriers cannot be created through this endpoint.
         */
        post: operations["createCarrier"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shipments/{shipmentId}/legs": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: string;
            };
            cookie?: never;
        };
        /**
         * List shipment legs in sequence order
         * @description Available to all authenticated roles within the shipment's organization. Missing and foreign parent shipments return the same 404. Existing shipments without legs return an empty list. Responses are not cacheable.
         */
        get: operations["listShipmentLegs"];
        put?: never;
        /**
         * Add a pending leg to a shipment in the current organization
         * @description Requires super_admin, admin or dispatcher. Locations and optional carrier must be shared or owned by this organization. Carrier mode must match the leg. The leg and its LEG_CREATED event are saved atomically. Sequence must be positive and unique within the shipment. In PLANNED or IN_PROGRESS, insertion must preserve the complete non-cancelled route's endpoints, connections and known planned-time order; otherwise all writes roll back.
         */
        post: operations["createShipmentLeg"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/shipments/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get shipment event history in the current organization
         * @description Events are ordered by createdAt ASC, id ASC; responses are not cacheable.
         */
        get: operations["listShipmentEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/legs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** Get leg details through its parent organization */
        get: operations["getShipmentLeg"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Partially update a leg in the current organization
         * @description Requires super_admin, admin or dispatcher. Validates the merged state, including dates and carrier mode. Transitions are PENDING to READY to IN_PROGRESS to COMPLETED, with cancellation from any non-terminal state. Completed or cancelled parent shipments reject changes. Status and carrier events are generated by the server and saved atomically with the leg. In PLANNED or IN_PROGRESS, edits must preserve route endpoints, connections and known planned-time order. Cancelled legs are excluded; unknown dates do not reset known chronology.
         */
        patch: operations["updateShipmentLeg"];
        trace?: never;
    };
    "/legs/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Execute a leg status or carrier command and record its event
         * @description Requires super_admin, admin or dispatcher. Uses the same validation, locking and transaction logic as PATCH. Supports only LEG_STATUS_CHANGED and CARRIER_ASSIGNED. The server derives actor, parent IDs, timestamp and from/to metadata. An unchanged command returns 422.
         */
        post: operations["recordLegEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        SignupInput: {
            organizationName: string;
            /** Format: email */
            email: string;
            /**
             * Format: password
             * @description At least one non-whitespace character; whitespace is preserved exactly.
             */
            password: string;
            firstName: string;
            lastName: string;
        };
        SignupOrganization: {
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        SignupResponse: {
            data: {
                accessToken: string;
                /** @constant */
                tokenType: "Bearer";
                /** @constant */
                expiresIn: 900;
                user: components["schemas"]["User"] & {
                    /** @constant */
                    role?: "admin";
                };
                organization: components["schemas"]["SignupOrganization"];
            };
        };
        Pagination: {
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        UpdateShipment: {
            referenceNumber?: string;
            /** Format: uuid */
            originLocationId?: string;
            /** Format: uuid */
            destinationLocationId?: string;
            description?: string | null;
            status?: components["schemas"]["ShipmentStatus"];
        };
        UpdateShipmentLeg: {
            sequence?: number;
            transportMode?: components["schemas"]["TransportMode"];
            /** Format: uuid */
            originLocationId?: string;
            /** Format: uuid */
            destinationLocationId?: string;
            /** Format: uuid */
            carrierId?: string | null;
            /** Format: date-time */
            plannedDepartureAt?: string | null;
            /** Format: date-time */
            plannedArrivalAt?: string | null;
            /** Format: date-time */
            actualDepartureAt?: string | null;
            /** Format: date-time */
            actualArrivalAt?: string | null;
            status?: components["schemas"]["LegStatus"];
        };
        LegResponse: {
            data: {
                leg: components["schemas"]["ShipmentLeg"];
            };
        };
        /** @enum {string} */
        ShipmentEventType: "SHIPMENT_CREATED" | "SHIPMENT_STATUS_CHANGED" | "LEG_CREATED" | "LEG_STATUS_CHANGED" | "CARRIER_ASSIGNED";
        ShipmentEvent: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            shipmentId: string;
            /** Format: uuid */
            shipmentLegId: string | null;
            eventType: components["schemas"]["ShipmentEventType"];
            description: string | null;
            metadata: {
                [key: string]: unknown;
            };
            /** Format: uuid */
            createdBy: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        LegEventCommand: {
            /** @constant */
            eventType: "LEG_STATUS_CHANGED";
            description?: string | null;
            metadata: {
                status: components["schemas"]["LegStatus"];
            };
        } | {
            /** @constant */
            eventType: "CARRIER_ASSIGNED";
            description?: string | null;
            metadata: {
                /** Format: uuid */
                carrierId: string | null;
            };
        };
        /** @enum {string} */
        LegStatus: "PENDING" | "READY" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
        CreateShipmentLeg: {
            sequence: number;
            transportMode: components["schemas"]["TransportMode"];
            /** Format: uuid */
            originLocationId: string;
            /** Format: uuid */
            destinationLocationId: string;
            /** Format: uuid */
            carrierId?: string | null;
            /** Format: date-time */
            plannedDepartureAt?: string | null;
            /**
             * Format: date-time
             * @description Must not precede departure when both are supplied; a timezone is required.
             */
            plannedArrivalAt?: string | null;
        };
        ShipmentLeg: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            shipmentId: string;
            sequence: number;
            transportMode: components["schemas"]["TransportMode"];
            /** Format: uuid */
            carrierId: string | null;
            /** Format: uuid */
            originLocationId: string;
            /** Format: uuid */
            destinationLocationId: string;
            status: components["schemas"]["LegStatus"];
            /** Format: date-time */
            plannedDepartureAt: string | null;
            /** Format: date-time */
            plannedArrivalAt: string | null;
            /** Format: date-time */
            actualDepartureAt: string | null;
            /** Format: date-time */
            actualArrivalAt: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        /** @enum {string} */
        TransportMode: "ROAD" | "AIR";
        CreateCarrier: {
            /**
             * Format: uuid
             * @description Only super_admin may select the owner; omission uses the actor's associated organization.
             */
            organizationId?: string;
            name: string;
            transportMode: components["schemas"]["TransportMode"];
        };
        Carrier: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            organizationId: string | null;
            name: string;
            transportMode: components["schemas"]["TransportMode"];
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        /** @enum {string} */
        LocationType: "CITY" | "WAREHOUSE" | "AIRPORT" | "OTHER";
        CreateLocation: {
            /**
             * Format: uuid
             * @description Only super_admin may select the owner; omission uses the actor's associated organization.
             */
            organizationId?: string;
            name: string;
            type: components["schemas"]["LocationType"];
            countryCode: string;
            city?: string | null;
            latitude: number;
            longitude: number;
            /** @description Non-null values are allowed only for airports. */
            iataCode?: string | null;
        };
        Location: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            organizationId: string | null;
            name: string;
            type: components["schemas"]["LocationType"];
            countryCode: string;
            city: string | null;
            latitude: number;
            longitude: number;
            iataCode: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        /** @enum {string} */
        ShipmentStatus: "DRAFT" | "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
        CreateShipment: {
            /**
             * Format: uuid
             * @description Only super_admin may select the owner; omission uses the actor's associated organization.
             */
            organizationId?: string;
            referenceNumber: string;
            /** Format: uuid */
            originLocationId: string;
            /** Format: uuid */
            destinationLocationId: string;
            description?: string | null;
        };
        Shipment: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            organizationId: string;
            referenceNumber: string;
            /** Format: uuid */
            originLocationId: string;
            /** Format: uuid */
            destinationLocationId: string;
            status: components["schemas"]["ShipmentStatus"];
            description: string | null;
            /** Format: uuid */
            createdBy: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        ShipmentResponse: {
            data: {
                shipment: components["schemas"]["Shipment"];
            };
        };
        /** @enum {string} */
        UserRole: "super_admin" | "admin" | "dispatcher" | "customer";
        CreateUser: {
            /**
             * Format: uuid
             * @description Defaults to the actor's organization; company admin may specify only their own.
             */
            organizationId?: string;
            /** Format: email */
            email: string;
            /**
             * Format: password
             * @description At least one non-whitespace character; whitespace is preserved exactly.
             */
            password: string;
            firstName: string;
            lastName: string;
            /** @description Only super_admin may assign super_admin; company admin may assign admin, dispatcher or customer. */
            role: components["schemas"]["UserRole"];
        };
        ManagedUser: components["schemas"]["User"] & {
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        User: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            organizationId: string;
            /** Format: email */
            email: string;
            firstName: string;
            lastName: string;
            role: components["schemas"]["UserRole"];
        };
        ErrorResponse: {
            error: {
                code: string;
                message: string;
                /** Format: uuid */
                requestId: string;
                details?: {
                    path: (string | number)[];
                    code: string;
                }[];
            };
        };
    };
    responses: {
        /** @description Invalid transition, incomplete shipment, invalid route, closed parent, date order or carrier mode mismatch. */
        BusinessRuleViolation: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Invalid JSON, resource ID or request validation failure. */
        ValidationError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Missing or invalid access token, or inactive session. */
        Unauthenticated: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Current role does not permit this operation. */
        Forbidden: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Resource is missing or belongs to another organization. */
        NotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Duplicate user email globally, or shipment reference, airport IATA code or leg sequence within its scope. */
        Conflict: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Internal failure; no internal details are exposed. */
        InternalError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        /** @description Authenticated; responses must not be cached. */
        SessionResponse: {
            headers: {
                /** @description refresh_token cookie; raw refresh values are never returned in JSON. */
                "Set-Cookie"?: string;
                "Cache-Control"?: "no-store";
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    data: {
                        accessToken: string;
                        /** @constant */
                        tokenType: "Bearer";
                        /** @constant */
                        expiresIn: 900;
                        user: components["schemas"]["User"];
                    };
                };
            };
        };
    };
    parameters: {
        /** @description Only super_admin may select an organization; omission gives a global list for that role. */
        OrganizationSelection: string;
    };
    requestBodies: {
        EmptyJson: {
            content: {
                /** @example {} */
                "application/json": Record<string, never>;
            };
        };
    };
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    signup: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignupInput"];
            };
        };
        responses: {
            /** @description Company, company administrator and session created; response must not be cached. */
            201: {
                headers: {
                    "Set-Cookie": components["responses"]["SessionResponse"]["headers"]["Set-Cookie"];
                    "Cache-Control"?: "no-store";
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignupResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            403: paths["/auth/login"]["post"]["responses"]["403"];
            409: components["responses"]["Conflict"];
            413: paths["/auth/login"]["post"]["responses"]["413"];
            415: paths["/auth/login"]["post"]["responses"]["415"];
            /** @description Five signup attempts per IP per minute exceeded. */
            429: {
                headers: {
                    /** @description Seconds until another attempt may be made. */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Registration failed; company, user and session were rolled back, with no cookie issued. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: email */
                    email: string;
                    /** Format: password */
                    password: string;
                };
            };
        };
        responses: {
            200: components["responses"]["SessionResponse"];
            /** @description Invalid JSON or request validation failure. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Unknown email or incorrect password; both return UNAUTHENTICATED. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Cross-site browser request rejected. */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description JSON body exceeds the application size limit. */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Request must use application/json with a supported encoding and charset. */
            415: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Too many login attempts. */
            429: {
                headers: {
                    /** @description Seconds until another attempt may be made. */
                    "Retry-After"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description Internal failure; no tokens are issued. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    refresh: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: components["requestBodies"]["EmptyJson"];
        responses: {
            200: components["responses"]["SessionResponse"];
            /** @description Missing, malformed, unknown, expired or revoked refresh token; clears the cookie. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            403: paths["/auth/login"]["post"]["responses"]["403"];
            415: paths["/auth/login"]["post"]["responses"]["415"];
            /** @description Rotation failed; all database changes were rolled back. */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: components["requestBodies"]["EmptyJson"];
        responses: {
            /** @description Session revoked; refresh_token cookie cleared using its original path and flags. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing, malformed or duplicate refresh cookie. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            403: paths["/auth/login"]["post"]["responses"]["403"];
            415: paths["/auth/login"]["post"]["responses"]["415"];
            500: paths["/auth/login"]["post"]["responses"]["500"];
        };
    };
    listUsers: {
        parameters: {
            query?: {
                page?: number;
                pageSize?: number;
                /** @description Global administrators may select any organization; company admins may select only their own. */
                organizationId?: string;
                role?: components["schemas"]["UserRole"];
                /** @description Exact, case-insensitive email filter; trimmed/lowercased. */
                email?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Authorized users and pagination; Cache-Control is no-store. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            users: components["schemas"]["ManagedUser"][];
                            pagination: components["schemas"]["Pagination"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            500: components["responses"]["InternalError"];
        };
    };
    createUser: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateUser"];
            };
        };
        responses: {
            /** @description Created user; Cache-Control is no-store. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            user: components["schemas"]["ManagedUser"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            500: components["responses"]["InternalError"];
        };
    };
    getCurrentUser: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current user. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            user: components["schemas"]["User"];
                        };
                    };
                };
            };
            /** @description Invalid JWT, deleted user, tenant mismatch or inactive session. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            500: paths["/auth/login"]["post"]["responses"]["500"];
        };
    };
    listShipments: {
        parameters: {
            query?: {
                /** @description Only super_admin may select an organization; omission gives a global list for that role. */
                organizationId?: components["parameters"]["OrganizationSelection"];
                page?: number;
                pageSize?: number;
                status?: components["schemas"]["ShipmentStatus"];
                referenceNumber?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Shipments and pagination from a consistent database snapshot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            shipments: components["schemas"]["Shipment"][];
                            pagination: {
                                page: number;
                                pageSize: number;
                                total: number;
                                totalPages: number;
                            };
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            500: components["responses"]["InternalError"];
        };
    };
    createShipment: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateShipment"];
            };
        };
        responses: {
            /** @description Created shipment. */
            201: {
                headers: {
                    /** @description URL of the new shipment. */
                    Location?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShipmentResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            500: components["responses"]["InternalError"];
        };
    };
    getShipment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Shipment details. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShipmentResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            404: components["responses"]["NotFound"];
            500: components["responses"]["InternalError"];
        };
    };
    updateShipment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateShipment"];
            };
        };
        responses: {
            /** @description Updated shipment. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShipmentResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["BusinessRuleViolation"];
            500: components["responses"]["InternalError"];
        };
    };
    listLocations: {
        parameters: {
            query?: {
                /** @description Only super_admin may select an organization; omission gives a global list for that role. */
                organizationId?: components["parameters"]["OrganizationSelection"];
                page?: number;
                pageSize?: number;
                type?: components["schemas"]["LocationType"];
                countryCode?: string;
                city?: string;
                iataCode?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Accessible locations and pagination from a consistent database snapshot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            locations: components["schemas"]["Location"][];
                            pagination: {
                                page: number;
                                pageSize: number;
                                total: number;
                                totalPages: number;
                            };
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            500: components["responses"]["InternalError"];
        };
    };
    createLocation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateLocation"];
            };
        };
        responses: {
            /** @description Created location. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            location: components["schemas"]["Location"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            500: components["responses"]["InternalError"];
        };
    };
    listCarriers: {
        parameters: {
            query?: {
                /** @description Only super_admin may select an organization; omission gives a global list for that role. */
                organizationId?: components["parameters"]["OrganizationSelection"];
                page?: number;
                pageSize?: number;
                transportMode?: components["schemas"]["TransportMode"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Accessible carriers and pagination from a consistent database snapshot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            carriers: components["schemas"]["Carrier"][];
                            pagination: {
                                page: number;
                                pageSize: number;
                                total: number;
                                totalPages: number;
                            };
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            500: components["responses"]["InternalError"];
        };
    };
    createCarrier: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCarrier"];
            };
        };
        responses: {
            /** @description Created carrier. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            carrier: components["schemas"]["Carrier"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            500: components["responses"]["InternalError"];
        };
    };
    listShipmentLegs: {
        parameters: {
            query?: {
                page?: number;
                pageSize?: number;
                status?: components["schemas"]["LegStatus"];
                transportMode?: components["schemas"]["TransportMode"];
            };
            header?: never;
            path: {
                shipmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Legs ordered by numeric sequence ascending and pagination from one snapshot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            legs: components["schemas"]["ShipmentLeg"][];
                            pagination: {
                                page: number;
                                pageSize: number;
                                total: number;
                                totalPages: number;
                            };
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            404: components["responses"]["NotFound"];
            500: components["responses"]["InternalError"];
        };
    };
    createShipmentLeg: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateShipmentLeg"];
            };
        };
        responses: {
            /** @description Created leg with PENDING status and null actual times. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            leg: components["schemas"]["ShipmentLeg"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            /** @description Carrier mode mismatch, closed parent or invalid planned route. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            500: components["responses"]["InternalError"];
        };
    };
    listShipmentEvents: {
        parameters: {
            query?: {
                page?: number;
                pageSize?: number;
                eventType?: components["schemas"]["ShipmentEventType"];
                shipmentLegId?: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description History and pagination from a consistent database snapshot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            events: components["schemas"]["ShipmentEvent"][];
                            pagination: components["schemas"]["Pagination"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            404: components["responses"]["NotFound"];
            500: components["responses"]["InternalError"];
        };
    };
    getShipmentLeg: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Leg details; response is not cacheable. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            404: components["responses"]["NotFound"];
            500: components["responses"]["InternalError"];
        };
    };
    updateShipmentLeg: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateShipmentLeg"];
            };
        };
        responses: {
            /** @description Updated leg. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegResponse"];
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["BusinessRuleViolation"];
            500: components["responses"]["InternalError"];
        };
    };
    recordLegEvent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LegEventCommand"];
            };
        };
        responses: {
            /** @description Recorded event; the leg was changed in the same transaction. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            event: components["schemas"]["ShipmentEvent"];
                        };
                    };
                };
            };
            400: components["responses"]["ValidationError"];
            401: components["responses"]["Unauthenticated"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["BusinessRuleViolation"];
            500: components["responses"]["InternalError"];
        };
    };
}
