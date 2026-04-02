const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const { checkLogin } = require("../utils/authHandler");
const messageModel = require("../schemas/messages");

router.get("/:userId", checkLogin, async function (req, res, next) {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).send({ message: "userId khong hop le" });
    }

    const messages = await messageModel
      .find({
        $or: [
          { from: currentUserId, to: userId },
          { from: userId, to: currentUserId },
        ],
      })
      .sort({ createdAt: 1 });

    res.send(messages);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

router.post("/", checkLogin, async function (req, res, next) {
  try {
    const currentUserId = req.user._id;
    const { to, messageContent } = req.body;

    if (!mongoose.Types.ObjectId.isValid(to)) {
      return res.status(400).send({ message: "to khong hop le" });
    }

    if (!messageContent || !messageContent.type || !messageContent.text) {
      return res
        .status(400)
        .send({ message: "messageContent bat buoc co type va text" });
    }

    if (!["file", "text"].includes(messageContent.type)) {
      return res
        .status(400)
        .send({ message: "messageContent.type chi ho tro file hoac text" });
    }

    const newMessage = await messageModel.create({
      from: currentUserId,
      to,
      messageContent: {
        type: messageContent.type,
        text: messageContent.text,
      },
    });

    res.send(newMessage);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

router.get("/", checkLogin, async function (req, res, next) {
  try {
    const currentUserId = new mongoose.Types.ObjectId(req.user._id);

    const latestMessages = await messageModel.aggregate([
      {
        $match: {
          $or: [{ from: currentUserId }, { to: currentUserId }],
        },
      },
      {
        $addFields: {
          otherUser: {
            $cond: [{ $eq: ["$from", currentUserId] }, "$to", "$from"],
          },
        },
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $group: {
          _id: "$otherUser",
          message: { $first: "$$ROOT" },
        },
      },
      {
        $replaceRoot: {
          newRoot: "$message",
        },
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
    ]);

    res.send(latestMessages);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

module.exports = router;
