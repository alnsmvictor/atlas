import { Component } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { CommonModule } from "@angular/common";
import { AuthService } from "../../../../core/services/auth.service";
import { WorkspaceService } from "../../../../core/services/workspace.service";

@Component({
  selector: "app-login-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: "./login.page.html",
  styleUrl: "./login.page.scss",
})
export class LoginPage {
  showPassword = false;
  isLoading = false;
  errorMessage = "";

  loginForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private workspaceService: WorkspaceService,
    private router: Router
  ) {
    this.loginForm = this.fb.group({
      email: ["", [Validators.required, Validators.email]],
      password: ["", [Validators.required]],
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = "";

    const { email, password } = this.loginForm.getRawValue();

    this.authService.login({ email: email!, password: password! }).subscribe({
      next: (response) => {
        this.authService.saveSession(response.accessToken, response.refreshToken);

        this.workspaceService.getAll().subscribe({
          next: (workspaces) => {
            if (workspaces.length > 0) {
              this.workspaceService.saveWorkspace(workspaces[0].id);
              this.router.navigate(["/app/dashboard"]);
            }
            this.isLoading = false;
          },
          error: () => {
            this.errorMessage = "Não foi possível carregar seus workspaces.";
            this.isLoading = false;
          },
        });
      },
      error: () => {
        this.errorMessage = "Email ou senha inválidos.";
        this.isLoading = false;
      },
    });
  }
}
