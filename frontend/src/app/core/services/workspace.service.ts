import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { Workspace } from "../models/workspace.model";

@Injectable({
  providedIn: "root",
})
export class WorkspaceService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

  constructor(private http: HttpClient) {}

  getAll(): Observable<Workspace[]> {
    return this.http.get<Workspace[]>(`${this.apiUrl}/workspaces`);
  }

  saveWorkspace(workspaceId: string): void {
    localStorage.setItem("atlas_workspace", workspaceId);
  }

  getWorkspace(): string | null {
    return localStorage.getItem("atlas_workspace");
  }
}