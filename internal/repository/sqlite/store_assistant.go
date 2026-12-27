package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/uuid"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	assistantConversationColumns = `id, ref, title, created_at, updated_at`
	assistantMessageColumns      = `id, ref, conversation_ref, role, content, created_at`
	assistantProposalColumns     = `id, ref, conversation_ref, kind, payload, status, result_ref,
		created_at, decided_at`
)

func (s *Store) CreateAssistantConversation(
	ctx context.Context,
	conversation entity.AssistantConversation,
) (entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreateAssistantConversation")
	defer endSpan()

	now := time.Now().UTC()

	if conversation.Ref == "" {
		conversation.Ref = uuid.New()
	}

	if conversation.CreatedAt.IsZero() {
		conversation.CreatedAt = now
	}

	if conversation.UpdatedAt.IsZero() {
		conversation.UpdatedAt = conversation.CreatedAt
	}

	result, err := s.db.ExecContext(ctx, `
		INSERT INTO assistant_conversations (ref, title, created_at, updated_at)
		VALUES (?, ?, ?, ?)`,
		conversation.Ref, conversation.Title,
		conversation.CreatedAt.Format(constant.TimestampLayout),
		conversation.UpdatedAt.Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.AssistantConversation{}, fmt.Errorf("create assistant conversation: %w", err)
	}

	if conversation.ID, err = result.LastInsertId(); err != nil {
		return entity.AssistantConversation{}, fmt.Errorf("assistant conversation id: %w", err)
	}

	return conversation, nil
}

func (s *Store) AssistantConversationByRef(
	ctx context.Context,
	ref string,
) (entity.AssistantConversation, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AssistantConversationByRef")
	defer endSpan()

	row := s.db.QueryRowContext(ctx,
		`SELECT `+assistantConversationColumns+` FROM assistant_conversations WHERE ref = ?`, ref)

	conversation, err := scanAssistantConversationRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.AssistantConversation{}, false, nil
	}

	if err != nil {
		return entity.AssistantConversation{}, false, fmt.Errorf("assistant conversation %q: %w", ref, err)
	}

	return conversation, true, nil
}

func (s *Store) ListAssistantConversations(
	ctx context.Context,
	limit int,
) ([]entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListAssistantConversations")
	defer endSpan()

	return scanRows(ctx, s.db, "assistant conversations",
		`SELECT `+assistantConversationColumns+` FROM assistant_conversations
		 ORDER BY updated_at DESC, id DESC LIMIT ?`,
		[]any{limit}, scanAssistantConversationRow)
}

func (s *Store) UpdateAssistantConversation(
	ctx context.Context,
	ref, title string,
	at time.Time,
) (entity.AssistantConversation, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.UpdateAssistantConversation")
	defer endSpan()

	row := s.db.QueryRowContext(ctx, `
		UPDATE assistant_conversations SET title = ?, updated_at = ?
		WHERE ref = ?
		RETURNING `+assistantConversationColumns,
		title, at.UTC().Format(constant.TimestampLayout), ref)

	conversation, err := scanAssistantConversationRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.AssistantConversation{}, fmt.Errorf(
			"%w: assistant conversation %s", entity.ErrNotFound, ref,
		)
	}

	if err != nil {
		return entity.AssistantConversation{}, fmt.Errorf("update assistant conversation %q: %w", ref, err)
	}

	return conversation, nil
}

func (s *Store) AppendAssistantMessage(
	ctx context.Context,
	message entity.AssistantMessage,
) (entity.AssistantMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AppendAssistantMessage")
	defer endSpan()

	if message.Ref == "" {
		message.Ref = uuid.New()
	}

	if message.CreatedAt.IsZero() {
		message.CreatedAt = time.Now().UTC()
	}

	result, err := s.db.ExecContext(ctx, `
		INSERT INTO assistant_messages (ref, conversation_ref, role, content, created_at)
		VALUES (?, ?, ?, ?, ?)`,
		message.Ref, message.ConversationRef, message.Role, message.Content,
		message.CreatedAt.Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.AssistantMessage{}, fmt.Errorf("append assistant message: %w", err)
	}

	if message.ID, err = result.LastInsertId(); err != nil {
		return entity.AssistantMessage{}, fmt.Errorf("assistant message id: %w", err)
	}

	return message, nil
}

func (s *Store) ListAssistantMessages(
	ctx context.Context,
	conversationRef string,
) ([]entity.AssistantMessage, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListAssistantMessages")
	defer endSpan()

	return scanRows(ctx, s.db, "assistant messages",
		`SELECT `+assistantMessageColumns+` FROM assistant_messages
		 WHERE conversation_ref = ? ORDER BY id`,
		[]any{conversationRef}, scanAssistantMessageRow)
}

func (s *Store) CreateAssistantProposal(
	ctx context.Context,
	proposal entity.AssistantProposal,
) (entity.AssistantProposal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.CreateAssistantProposal")
	defer endSpan()

	if proposal.Ref == "" {
		proposal.Ref = uuid.New()
	}

	if proposal.CreatedAt.IsZero() {
		proposal.CreatedAt = time.Now().UTC()
	}

	if proposal.Status == "" {
		proposal.Status = entity.AssistantProposalPending
	}

	result, err := s.db.ExecContext(ctx, `
		INSERT INTO assistant_proposals
			(ref, conversation_ref, kind, payload, status, result_ref, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		proposal.Ref, proposal.ConversationRef, proposal.Kind, proposal.Payload,
		proposal.Status, nullString(proposal.ResultRef),
		proposal.CreatedAt.Format(constant.TimestampLayout),
	)
	if err != nil {
		return entity.AssistantProposal{}, fmt.Errorf("create assistant proposal: %w", err)
	}

	if proposal.ID, err = result.LastInsertId(); err != nil {
		return entity.AssistantProposal{}, fmt.Errorf("assistant proposal id: %w", err)
	}

	return proposal, nil
}

func (s *Store) AssistantProposalByRef(
	ctx context.Context,
	ref string,
) (entity.AssistantProposal, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.AssistantProposalByRef")
	defer endSpan()

	row := s.db.QueryRowContext(ctx,
		`SELECT `+assistantProposalColumns+` FROM assistant_proposals WHERE ref = ?`, ref)

	proposal, err := scanAssistantProposalRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.AssistantProposal{}, false, nil
	}

	if err != nil {
		return entity.AssistantProposal{}, false, fmt.Errorf("assistant proposal %q: %w", ref, err)
	}

	return proposal, true, nil
}

func (s *Store) ListAssistantProposals(
	ctx context.Context,
	conversationRef string,
) ([]entity.AssistantProposal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.ListAssistantProposals")
	defer endSpan()

	return scanRows(ctx, s.db, "assistant proposals",
		`SELECT `+assistantProposalColumns+` FROM assistant_proposals
		 WHERE conversation_ref = ? ORDER BY id`,
		[]any{conversationRef}, scanAssistantProposalRow)
}

func (s *Store) SetAssistantProposalStatus(
	ctx context.Context,
	ref, status, resultRef string,
	at time.Time,
) (entity.AssistantProposal, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Repository.Sqlite.SetAssistantProposalStatus")
	defer endSpan()

	row := s.db.QueryRowContext(ctx, `
		UPDATE assistant_proposals
		SET status = ?, result_ref = ?, decided_at = ?
		WHERE ref = ?
		RETURNING `+assistantProposalColumns,
		status, nullString(resultRef), at.UTC().Format(constant.TimestampLayout), ref)

	proposal, err := scanAssistantProposalRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return entity.AssistantProposal{}, fmt.Errorf("%w: assistant proposal %s", entity.ErrNotFound, ref)
	}

	if err != nil {
		return entity.AssistantProposal{}, fmt.Errorf("update assistant proposal %q: %w", ref, err)
	}

	return proposal, nil
}

func scanAssistantConversationRow(scanner rowScanner) (entity.AssistantConversation, error) {
	var (
		conversation entity.AssistantConversation
		createdRaw   string
		updatedRaw   string
	)

	if err := scanner.Scan(&conversation.ID, &conversation.Ref, &conversation.Title,
		&createdRaw, &updatedRaw); err != nil {
		return entity.AssistantConversation{}, err
	}

	var err error

	if conversation.CreatedAt, err = time.Parse(constant.TimestampLayout, createdRaw); err != nil {
		return entity.AssistantConversation{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	if conversation.UpdatedAt, err = time.Parse(constant.TimestampLayout, updatedRaw); err != nil {
		return entity.AssistantConversation{}, fmt.Errorf("updated_at %q: %w", updatedRaw, err)
	}

	return conversation, nil
}

func scanAssistantMessageRow(scanner rowScanner) (entity.AssistantMessage, error) {
	var (
		message    entity.AssistantMessage
		createdRaw string
	)

	if err := scanner.Scan(&message.ID, &message.Ref, &message.ConversationRef,
		&message.Role, &message.Content, &createdRaw); err != nil {
		return entity.AssistantMessage{}, err
	}

	created, err := time.Parse(constant.TimestampLayout, createdRaw)
	if err != nil {
		return entity.AssistantMessage{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	message.CreatedAt = created

	return message, nil
}

func scanAssistantProposalRow(scanner rowScanner) (entity.AssistantProposal, error) {
	var (
		proposal   entity.AssistantProposal
		status     string
		resultRef  sql.NullString
		createdRaw string
		decidedRaw sql.NullString
	)

	if err := scanner.Scan(&proposal.ID, &proposal.Ref, &proposal.ConversationRef,
		&proposal.Kind, &proposal.Payload, &status, &resultRef,
		&createdRaw, &decidedRaw); err != nil {
		return entity.AssistantProposal{}, err
	}

	proposal.Status = status
	proposal.ResultRef = resultRef.String

	created, err := time.Parse(constant.TimestampLayout, createdRaw)
	if err != nil {
		return entity.AssistantProposal{}, fmt.Errorf("created_at %q: %w", createdRaw, err)
	}

	proposal.CreatedAt = created

	if decidedRaw.Valid {
		decided, parseErr := time.Parse(constant.TimestampLayout, decidedRaw.String)
		if parseErr != nil {
			return entity.AssistantProposal{}, fmt.Errorf("decided_at %q: %w", decidedRaw.String, parseErr)
		}

		proposal.DecidedAt = &decided
	}

	return proposal, nil
}
