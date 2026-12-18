/**
 * Campaign editor: a modal for a campaign's name, message, greeting, and optional link, plus the
 * texting method shared by every campaign, with a live preview. Deleting asks first.
 */

import { buildCampaignMessage } from './campaignMessageHelper';
import {
  createCampaign,
  deleteCampaign,
  updateCampaign,
  validateCampaignDraft,
} from './campaignStorage';
import { Constants, Dom, Regex, Types } from './types';
import {
  buildChevronSelect,
  createStandardModal,
  createStyledElement,
  fillSelect,
  getPlatform,
  normalizeGreetingStyle,
  normalizeTextingMethod,
  replaceTemplate,
  showConfirmationModal,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Opens the editor for a new or existing campaign. Saving validates the fields and keeps the
 * editor open with a message when something is wrong.
 *
 * @param options - Campaign to edit (null for a new one), texting method, and save callback.
 */
export function openCampaignEditor(options: Types.EditorOptions): void {
  const fields = buildEditorFields(options);
  const updatePreview = (): void => {
    fields.preview.textContent = buildCampaignMessage(readDraft(fields), {
      firstName: Constants.TEXTING_PREVIEW_FIRST_NAME,
      lastName: Constants.TEXTING_PREVIEW_LAST_NAME,
      gender: Constants.TEXTING_PREVIEW_GENDER,
    });
  };
  fields.form.addEventListener('input', updatePreview);
  fields.form.addEventListener('change', updatePreview);
  updatePreview();

  const deleteButton: Types.ModalButton[] = options.campaign
    ? [
        {
          text: Constants.CAMPAIGN_DELETE_LABEL,
          type: 'danger',
          onClick: () => handleDelete(options, fields),
        },
      ]
    : [];
  const modal = createStandardModal({
    id: Dom.CAMPAIGN_EDITOR_ID,
    title: options.campaign
      ? Constants.CAMPAIGN_EDITOR_EDIT_TITLE
      : Constants.CAMPAIGN_EDITOR_NEW_TITLE,
    content: fields.form,
    width: Dom.CAMPAIGN_EDITOR_WIDTH,
    buttons: [
      ...deleteButton,
      { text: Constants.CAMPAIGN_CANCEL_LABEL, type: 'secondary' },
      {
        text: Constants.CAMPAIGN_SAVE_LABEL,
        type: 'primary',
        onClick: () => handleSave(options, fields),
      },
    ],
  });
  // Typing in the editor must not re-render the page's Text column
  modal.setAttribute(Dom.TEXTING_UI_ATTR, '');
  const deleteControl = Array.from(modal.querySelectorAll('button')).find(
    (button) => button.textContent === Constants.CAMPAIGN_DELETE_LABEL
  );
  if (deleteControl) {
    Object.assign(
      deleteControl.style,
      Dom.CAMPAIGN_DANGER_BUTTON_STYLE,
      Dom.CAMPAIGN_PUSH_START_STYLE
    );
  }
  fields.name.focus();
}

/**
 * Asks before deleting a campaign and its texted marks, then deletes it. Used by the editor and
 * the panel's Delete button.
 *
 * @param campaign - Campaign to delete.
 * @returns Whether the user confirmed, and the saved store (null when cancelled or not saved).
 */
export async function confirmDeleteCampaign(
  campaign: Types.Campaign
): Promise<Types.DeleteOutcome> {
  const confirmed = await showConfirmationModal({
    title: Constants.CAMPAIGN_DELETE_CONFIRM_TITLE,
    message: replaceTemplate(Constants.CAMPAIGN_DELETE_CONFIRM_MESSAGE, { name: campaign.name }),
    confirmText: Constants.CAMPAIGN_DELETE_LABEL,
    confirmColor: 'danger',
  });
  if (!confirmed) return { confirmed, store: null };
  return { confirmed, store: await deleteCampaign(campaign.id) };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Validates and saves the fields; returns true to keep the editor open. */
async function handleSave(
  options: Types.EditorOptions,
  fields: Types.EditorFields
): Promise<boolean> {
  const { draft, error } = validateCampaignDraft(readDraft(fields));
  if (error) return showError(fields, error, fieldForError(fields, error));
  const method = normalizeTextingMethod(fields.method.value);
  const store = options.campaign
    ? await updateCampaign(options.campaign.id, draft, method)
    : await createCampaign(draft, method);
  if (!store) return showError(fields, Constants.CAMPAIGN_SAVE_FAILED);
  options.onSaved(store);
  return false;
}

/** Asks before deleting the campaign; returns true to keep the editor open. */
async function handleDelete(
  options: Types.EditorOptions,
  fields: Types.EditorFields
): Promise<boolean> {
  if (!options.campaign) return true;
  const { confirmed, store } = await confirmDeleteCampaign(options.campaign);
  if (!confirmed) return true;
  if (!store) return showError(fields, Constants.CAMPAIGN_SAVE_FAILED);
  options.onSaved(store);
  return false;
}

/** Shows an error under the fields, focuses the field at fault, and keeps the editor open. */
function showError(
  fields: Types.EditorFields,
  message: string,
  control: HTMLInputElement | HTMLTextAreaElement | null = null
): boolean {
  for (const field of [fields.name, fields.message, fields.link]) {
    if (field === control) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }
  fields.error.textContent = message;
  control?.focus();
  return true;
}

/** Returns the field a validation error is about. */
function fieldForError(
  fields: Types.EditorFields,
  error: string
): HTMLInputElement | HTMLTextAreaElement | null {
  if (error === Constants.CAMPAIGN_NAME_REQUIRED) return fields.name;
  if (error === Constants.CAMPAIGN_MESSAGE_REQUIRED) return fields.message;
  if (error === Constants.CAMPAIGN_LINK_INVALID) return fields.link;
  return null;
}

/** Returns the texting method help: the Windows setup note is left out on a Mac. */
function describeMethodHelp(): string {
  if (Regex.MAC_PLATFORM.test(getPlatform())) return Constants.CAMPAIGN_METHOD_HELP;
  return `${Constants.CAMPAIGN_METHOD_HELP} ${Constants.TEXTING_METHOD_HELP}`;
}

/** Reads the editor's current values. */
function readDraft(fields: Types.EditorFields): Types.CampaignDraft {
  return {
    name: fields.name.value,
    message: fields.message.value,
    greetingStyle: normalizeGreetingStyle(fields.greeting.value),
    link: fields.link.value,
  };
}

/** Builds the editor form, filled from the campaign being edited or the defaults. */
function buildEditorFields(options: Types.EditorOptions): Types.EditorFields {
  const { campaign } = options;
  const form = createStyledElement('div', Dom.CAMPAIGN_FORM_STYLE);

  const name = buildControl('input', Dom.CAMPAIGN_NAME_INPUT_ID);
  name.type = 'text';
  name.maxLength = Constants.CAMPAIGN_NAME_MAX_LENGTH;
  name.placeholder = Constants.CAMPAIGN_NAME_PLACEHOLDER;
  name.value = campaign?.name ?? '';

  const message = buildControl('textarea', Dom.CAMPAIGN_MESSAGE_INPUT_ID);
  message.rows = Dom.CAMPAIGN_MESSAGE_ROWS;
  message.value = campaign?.message ?? Constants.CAMPAIGN_DEFAULT_MESSAGE;

  const greetingPicker = buildSelect(
    Dom.CAMPAIGN_GREETING_SELECT_ID,
    Constants.TEXTING_GREETING_OPTIONS
  );
  const greeting = greetingPicker.select;
  greeting.value = campaign?.greetingStyle ?? Constants.TEXTING_DEFAULT_GREETING_STYLE;

  const link = buildControl('input', Dom.CAMPAIGN_LINK_INPUT_ID);
  link.type = 'url';
  link.placeholder = Constants.CAMPAIGN_LINK_PLACEHOLDER;
  link.value = campaign?.link ?? '';

  const methodPicker = buildSelect(Dom.CAMPAIGN_METHOD_SELECT_ID, Constants.TEXTING_METHOD_OPTIONS);
  const method = methodPicker.select;
  method.value = options.textingMethod;

  const preview = createStyledElement('div', Dom.CAMPAIGN_PREVIEW_STYLE);
  preview.id = Dom.CAMPAIGN_PREVIEW_ID;
  const error = createStyledElement('div', Dom.CAMPAIGN_ERROR_STYLE);
  error.id = Dom.CAMPAIGN_ERROR_ID;
  error.setAttribute('role', 'alert');

  form.append(
    buildField(Constants.CAMPAIGN_NAME_FIELD, name),
    buildField(Constants.CAMPAIGN_MESSAGE_FIELD, message, Constants.CAMPAIGN_MESSAGE_HELP),
    buildField(Constants.CAMPAIGN_GREETING_FIELD, greetingPicker.wrapper, '', greeting.id),
    buildField(Constants.CAMPAIGN_LINK_FIELD, link),
    buildField(
      Constants.CAMPAIGN_METHOD_FIELD,
      methodPicker.wrapper,
      describeMethodHelp(),
      method.id
    ),
    buildField(
      replaceTemplate(Constants.CAMPAIGN_PREVIEW_FIELD, {
        name: `${Constants.TEXTING_PREVIEW_FIRST_NAME} ${Constants.TEXTING_PREVIEW_LAST_NAME}`,
      }),
      preview
    ),
    error
  );
  return { form, name, message, greeting, link, method, preview, error };
}

/** Builds a styled form control with an ID. */
function buildControl<K extends 'input' | 'select' | 'textarea'>(
  tag: K,
  id: string
): HTMLElementTagNameMap[K] {
  const control = createStyledElement(tag, Dom.CAMPAIGN_INPUT_STYLE);
  control.id = id;
  return control;
}

/** Builds a select with a drawn chevron and the given choices. */
function buildSelect(id: string, choices: readonly Types.SelectOption[]): Types.ChevronSelect {
  const picker = buildChevronSelect(id, Dom.CAMPAIGN_EDITOR_SELECT_STYLE);
  fillSelect(picker.select, choices);
  return picker;
}

/** Wraps a control with its label and optional help text, which the control is described by. */
function buildField(
  label: string,
  control: HTMLElement,
  help: string = '',
  labelFor: string = control.id
): HTMLElement {
  const field = createStyledElement('div', Dom.CAMPAIGN_FIELD_STYLE);
  const labelElement = createStyledElement('label', Dom.CAMPAIGN_LABEL_STYLE, label);
  if (labelFor) labelElement.htmlFor = labelFor;
  field.append(labelElement, control);
  if (!help) return field;
  const helpElement = createStyledElement('span', Dom.CAMPAIGN_HELP_STYLE, help);
  field.appendChild(helpElement);
  if (labelFor) {
    helpElement.id = `${labelFor}${Dom.CAMPAIGN_HELP_ID_SUFFIX}`;
    field.querySelector(`#${labelFor}`)?.setAttribute('aria-describedby', helpElement.id);
  }
  return field;
}
