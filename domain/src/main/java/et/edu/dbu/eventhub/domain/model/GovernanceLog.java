package et.edu.dbu.eventhub.domain.model;

import jakarta.persistence.*;

@Entity
@Table(name = "governance_logs")
public class GovernanceLog {

    @Id
    private String id;

    @Column(length = 500, nullable = false)
    private String action;

    private String actor;
    private String timestamp;

    public GovernanceLog() {}

    public GovernanceLog(String id, String action, String actor, String timestamp) {
        this.id = id;
        this.action = action;
        this.actor = actor;
        this.timestamp = timestamp;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getActor() { return actor; }
    public void setActor(String actor) { this.actor = actor; }

    public String getTimestamp() { return timestamp; }
    public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
}
