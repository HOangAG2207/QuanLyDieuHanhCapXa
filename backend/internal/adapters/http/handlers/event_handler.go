package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// SSEEvent represents a real-time notification pushed to connected clients.
type SSEEvent struct {
	Type     string `json:"type"`
	Resource string `json:"resource,omitempty"`
	RoleCode string `json:"role_code,omitempty"`
	UserID   string `json:"user_id,omitempty"`
}

// EventHub manages active SSE client subscriptions and broadcasts events without blocking.
type EventHub struct {
	mu      sync.RWMutex
	clients map[chan SSEEvent]struct{}
}

// NewEventHub creates an empty SSE EventHub.
func NewEventHub() *EventHub {
	return &EventHub{
		clients: make(map[chan SSEEvent]struct{}),
	}
}

// Subscribe registers a new client channel and returns an unsubscribe cleanup callback.
func (h *EventHub) Subscribe() (chan SSEEvent, func()) {
	ch := make(chan SSEEvent, 16)
	h.mu.Lock()
	h.clients[ch] = struct{}{}
	h.mu.Unlock()

	var once sync.Once
	unsubscribe := func() {
		once.Do(func() {
			h.mu.Lock()
			delete(h.clients, ch)
			close(ch)
			h.mu.Unlock()
		})
	}
	return ch, unsubscribe
}

// Broadcast delivers an event to all currently connected clients (drops if a client buffer is full).
func (h *EventHub) Broadcast(evt SSEEvent) {
	if h == nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for ch := range h.clients {
		select {
		case ch <- evt:
		default:
		}
	}
}

// EventHandler serves the SSE stream endpoint (/api/v1/events/stream).
type EventHandler struct {
	hub *EventHub
}

// NewEventHandler creates an EventHandler backed by the shared EventHub.
func NewEventHandler(hub *EventHub) *EventHandler {
	return &EventHandler{hub: hub}
}

// Stream keeps a Server-Sent Events connection open for authenticated users.
func (h *EventHandler) Stream(c *gin.Context) {
	flusher, ok := c.Writer.(http.Flusher)
	if !ok {
		c.AbortWithStatus(http.StatusInternalServerError)
		return
	}

	c.Header("Content-Type", "text/event-stream; charset=utf-8")
	c.Header("Cache-Control", "no-cache, no-transform")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")
	c.Status(http.StatusOK)

	_, _ = fmt.Fprint(c.Writer, "event: connected\ndata: {\"status\":\"ok\"}\n\n")
	flusher.Flush()

	ch, unsubscribe := h.hub.Subscribe()
	defer unsubscribe()

	ticker := time.NewTicker(25 * time.Second)
	defer ticker.Stop()

	ctx := c.Request.Context()
	for {
		select {
		case <-ctx.Done():
			return
		case evt, open := <-ch:
			if !open {
				return
			}
			payload, err := json.Marshal(evt)
			if err != nil {
				continue
			}
			_, _ = fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", evt.Type, payload)
			flusher.Flush()
		case <-ticker.C:
			_, _ = fmt.Fprint(c.Writer, ": ping\n\n")
			flusher.Flush()
		}
	}
}
