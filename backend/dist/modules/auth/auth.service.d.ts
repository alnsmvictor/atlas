import { RegisterDTO } from "./auth.types";
export declare class AuthService {
    register(data: RegisterDTO): Promise<{
        id: string;
        email: string;
        name: string;
        passwordHash: string;
        createdAt: Date;
        updatedAt: Date;
    }>;
}
export declare const authService: AuthService;
//# sourceMappingURL=auth.service.d.ts.map