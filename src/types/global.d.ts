export interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  scope: string;
  token_type: string;
  error?: string;
  error_description?: string;
}

export interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: '' | 'consent' | 'select_account';
  }) => void;
}

export interface GoogleDocsViewInstance {
  setIncludeFolders: (flag: boolean) => GoogleDocsViewInstance;
  setSelectFolderEnabled: (flag: boolean) => GoogleDocsViewInstance;
}

export interface GooglePickerBuilderInstance {
  addView: (view: GoogleDocsViewInstance) => GooglePickerBuilderInstance;
  enableFeature: (feature: string) => GooglePickerBuilderInstance;
  setOAuthToken: (token: string) => GooglePickerBuilderInstance;
  setDeveloperKey: (key: string) => GooglePickerBuilderInstance;
  setTitle: (title: string) => GooglePickerBuilderInstance;
  setCallback: (
    cb: (data: { action: string; docs?: Array<{ id: string; name: string }> }) => void,
  ) => GooglePickerBuilderInstance;
  build: () => { setVisible: (visible: boolean) => void };
}

declare global {
  interface Window {
    gapi?: {
      load: (api: string, callback: () => void) => void;
    };
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GoogleTokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
      picker?: {
        PickerBuilder: new () => GooglePickerBuilderInstance;
        DocsView: new (viewId: string) => GoogleDocsViewInstance;
        ViewId: { FOLDERS: string };
        Action: { PICKED: string; CANCEL: string };
        Feature: { SUPPORT_DRIVES: string };
      };
    };
  }
}
